import argparse
import csv
import hashlib
import json
import math
import subprocess
import wave
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as xml

project = Path(__file__).resolve().parents[2]
montages = project / "premiere" / "montages"
fps = 25
sample_rate = 48000
samples_per_frame = sample_rate // fps
parser = argparse.ArgumentParser(description="Caler une section Premiere sur son XML de voix validé.")
parser.add_argument("plan", type=Path)
parser.add_argument("--cache-png", type=Path, help="PNG déjà rendus pour une scène, hors plages à régénérer.")
args = parser.parse_args()
plan = json.loads(args.plan.read_text(encoding="utf-8"))
output = project / plan["sortie"]
output.mkdir(parents=True, exist_ok=True)
media_path = output / plan["media"]
document = xml.parse(project / plan["voix"])
sequence = document.getroot().find("sequence")
if sequence is None or sequence.findtext("rate/timebase") != "25" or sequence.findtext("rate/ntsc") != "FALSE":
    raise ValueError("Il faut un XML Premiere avec une seule séquence à 25 i/s.")
duration = int(sequence.findtext("duration"))


def bounds(clip):
    return tuple(int(clip.findtext(field)) for field in ("start", "end", "in", "out"))


def read_voice():
    audio = sequence.find("media/audio")
    tracks = audio.findall("track")
    clips = tracks[0].findall("clipitem")
    timings = [bounds(clip) for clip in clips]
    if len(tracks) != 2 or [bounds(c) for c in tracks[1].findall("clipitem")] != timings:
        raise ValueError("Le montage voix doit contenir un clip stéréo par coupe.")
    if audio.findall(".//transitionitem") or any(
        p.findtext("value") != "1" or p.findall("keyframe") or p.findtext("parameterid") != "level"
        for p in audio.findall(".//effect/parameter")
    ):
        raise ValueError("Le contrôle audio PCM nécessite des clips à gain unitaire, sans transition.")
    paths = {f.get("id"): Path(unquote(urlsplit(f.findtext("pathurl")).path).lstrip("/"))
             for f in audio.findall(".//file") if f.find("pathurl") is not None}
    sources = {paths[c.find("file").get("id")] for c in clips}
    if len(sources) != 1:
        raise ValueError("Les repères du plan doivent renvoyer à un seul fichier audio source.")
    for (start, end, source_in, source_out) in timings:
        if end - start != source_out - source_in or start < 0:
            raise ValueError("La piste voix doit utiliser ses WAV à vitesse native.")
    return sources.pop(), timings


audio_path, voice = read_voice()


def voice_time(raw):
    if raw == "debut":
        return 0
    if raw == "fin":
        return duration
    target = round(raw * fps)
    for position, _, source_in, source_out in voice:
        if source_in <= target < source_out:
            return position + target - source_in
    raise ValueError(f"Le repère à {raw} s est hors des coupes conservées dans le WAV.")


def render_source(shot, directory, first, last):
    manifest = directory / "render.json"
    if manifest.exists():
        existing = json.loads(manifest.read_text(encoding="utf-8"))
        if (existing["scene"] == shot["scene"] and existing["fps"] == fps
                and ("style" not in shot or existing["style"] == shot["style"])
                and existing["firstFrame"] <= first and last <= existing["lastFrameExclusive"]):
            return
        raise ValueError(f"Le rendu dans {directory} ne couvre pas le plan demandé.")
    command = [
        "node", "scripts/render-scene.mjs", "--scene", shot["scene"], "--fps", str(fps),
        "--start", f"{(first - .001) / fps:.8f}" if first else "0",
        "--end", f"{(last - .001) / fps:.8f}", "--output", str(directory),
    ]
    if shot.get("style"):
        command.extend(["--style", shot["style"]])
    subprocess.run(command, cwd=project, check=True)


@lru_cache(maxsize=16384)
def digest(path):
    return hashlib.blake2b(path.read_bytes(), digest_size=12).digest()


def calm_frame(path, first, last):
    longest = 1
    start = still = first
    previous = digest(path(first))
    for index in range(first + 1, last):
        current = digest(path(index))
        if current != previous:
            start = index
        if index - start + 1 > longest:
            longest = index - start + 1
            still = start + longest // 2
        previous = current
    return still


def video_plan():
    clips = []
    for shot in plan["plans"]:
        points = [(voice_time(raw), math.ceil(source * fps - 1e-7), label[0] if label else shot["nom"])
                  for raw, source, *label in shot["points"]]
        first = min(point[1] for point in points)
        last = points[-1][1] + int(points[-1][1] == points[-2][1])
        directory = args.cache_png.resolve() if args.cache_png else output / shot["dossier"]
        render_source(shot, directory, first, last)
        overlays = []
        if args.cache_png:
            for patch in shot.get("mise_a_jour", []):
                a, b = [round(t * fps) for t in patch["plage"]]
                updated = output / patch["dossier"]
                render_source(shot, updated, a, b)
                overlays.append((a, b, updated))

        def image(index):
            folder = next((path for a, b, path in overlays if a <= index < b), directory)
            return folder / f"frame_{index:06}.png"

        def add(start, end, source_in, source_out, name):
            if start == end:
                return
            if start != (clips[-1]["end"] if clips else 0):
                raise ValueError(f"Rupture au début de {name}")
            clips.append(dict(start=start, end=end, source_in=source_in, source_out=source_out,
                              label=name, scene=shot["scene"], base=directory, overlays=overlays))

        for (start, a, name), (end, b, _) in zip(points, points[1:]):
            if start >= end or a > b:
                raise ValueError(f"Repères non croissants pour {name}")
            extra = (end - start) - (b - a)
            if a == b or extra <= 0:
                add(start, end, a, b, name)
            else:
                still = calm_frame(image, a, b)
                pause = start + still - a
                add(start, pause, a, still, name)
                add(pause, pause + extra, still, still, f"Arrêt · {name}")
                add(pause + extra, end, still, b, name)
    if clips[-1]["end"] != duration:
        raise ValueError("La fin de l’image doit correspondre à la fin de la voix.")
    return clips


def encode_media(clips):
    temporary = media_path.with_suffix(".tmp.mp4")
    command = [
        "ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "image2pipe", "-vcodec", "png",
        "-framerate", str(fps), "-i", "pipe:0",
        "-vf", "scale=out_color_matrix=bt709,format=yuv420p",
        "-c:v", "libx264", "-threads", "5", "-preset", "fast", "-crf", "14",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-movflags", "+faststart", str(temporary),
    ]
    previous = None
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for item in clips:
            width = item["end"] - item["start"]
            source_width = item["source_out"] - item["source_in"]
            for offset in range(width):
                index = item["source_in"] + offset * source_width // width
                folder = next((p for a, b, p in item["overlays"] if a <= index < b), item["base"])
                path = folder / f"frame_{index:06}.png"
                if path != previous:
                    image = path.read_bytes()
                    previous = path
                encoder.stdin.write(image)
        encoder.stdin.close()
        if encoder.wait() != 0:
            raise RuntimeError("Échec du rendu vidéo.")
    temporary.replace(media_path)


def values(parent, **fields):
    for tag, value in fields.items():
        xml.SubElement(parent, tag).text = str(value)


def write_xml(clips):
    picture = sequence.find("media/video")
    if picture.findall("track/clipitem"):
        raise ValueError("L’XML d’entrée doit contenir uniquement les coupes voix.")
    track = picture.find("track")
    if track is None:
        track = xml.SubElement(picture, "track")
    sequence.set("id", f"sequence-image-{args.plan.stem}")
    for tag in ("uuid",):
        if sequence.find(tag) is not None:
            sequence.remove(sequence.find(tag))
    sequence.set("MZ.EditLine", "0")
    sequence.set("TL.SQVisibleBaseTime", "0")
    sequence.find("name").text = plan["nom"]
    for index, item in enumerate(clips, 1):
        clip = xml.SubElement(track, "clipitem", id=f"montage-v-{index}")
        values(clip, name=item["label"], masterclipid="master-montage-image", enabled="TRUE", duration=duration)
        clip.append(xml.fromstring(xml.tostring(sequence.find("rate"))))
        start, end = item["start"], item["end"]
        values(clip, start=start, end=end, **{"in": start, "out": end})
        file = xml.SubElement(clip, "file", id="file-montage-image")
        if index == 1:
            values(file, name=media_path.name, pathurl=media_path.as_uri().replace("file:///", "file://localhost/"))
            file.append(xml.fromstring(xml.tostring(sequence.find("rate"))))
            values(file, duration=duration)
            media = xml.SubElement(xml.SubElement(file, "media"), "video")
            media.append(xml.fromstring(xml.tostring(picture.find("format/samplecharacteristics"))))
    xml.indent(document, space="  ")
    (montages / plan["xml"]).write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'
        + xml.tostring(document.getroot(), encoding="unicode") + "\n", encoding="utf-8",
    )


def write_metadata(clips):
    suffix = args.plan.stem.removeprefix("Plan-")
    video = [{key: value for key, value in item.items() if key not in {"base", "overlays"}} for item in clips]
    for item in video:
        item["hold"] = item["source_in"] == item["source_out"]
    (montages / f"Calage-{suffix}.json").write_text(json.dumps({
        "fps": fps, "sequence_frames": duration,
        "audio": [{"source_in": a, "source_out": b, "start": pos} for pos, _, a, b in voice],
        "video": video,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with (montages / f"Reperes-{suffix}.csv").open("w", newline="", encoding="utf-8-sig") as file:
        table = csv.writer(file, delimiter=";")
        table.writerow(["Plan", "Début montage (s)", "Fin montage (s)", "Scène", "Image entrée", "Image sortie"])
        for item in video:
            table.writerow([item["label"], item["start"] / fps, item["end"] / fps,
                            item["scene"], item["source_in"], item["source_out"]])


def preview():
    with wave.open(str(audio_path), "rb") as source:
        if (source.getframerate(), source.getnchannels(), source.getsampwidth()) != (sample_rate, 2, 2):
            raise ValueError("Le WAV de voix doit être en PCM stéréo 48 kHz.")
        command = [
            "ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(media_path),
            "-f", "s16le", "-ac", "2", "-ar", str(sample_rate), "-i", "pipe:0",
            "-map", "0:v", "-map", "1:a", "-vf", "scale=1280:720", "-c:v", "libx264",
            "-threads", "4", "-preset", "veryfast", "-crf", "22", "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart", str(output / "Apercu.mp4"),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            cursor = 0
            for start, end, a, b in voice:
                encoder.stdin.write(bytes((start - cursor) * samples_per_frame * 4))
                source.setpos(a * samples_per_frame)
                encoder.stdin.write(source.readframes((b - a) * samples_per_frame))
                cursor = end
            encoder.stdin.write(bytes((duration - cursor) * samples_per_frame * 4))
            encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError("Échec de l’aperçu avec la voix.")


clips = video_plan()
encode_media(clips)
write_xml(clips)
write_metadata(clips)
preview()
print(f"{plan['nom']} | {duration / fps:.2f} s | {len(voice)} coupes audio | {len(clips)} clips vidéo")
