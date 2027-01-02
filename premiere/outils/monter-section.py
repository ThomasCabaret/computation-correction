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
parser.add_argument("--calage-enregistre", action="store_true", help="Régénérer le MP4 HD à partir du calage et du XML enregistrés.")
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
    source = sources.pop()
    local_source = project / "media" / "clean" / source.name
    return (local_source if local_source.is_file() else source), timings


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


def scene_points(shot):
    return [(voice_time(raw), math.ceil(source * fps - 1e-7), label[0] if label else shot["nom"])
            for raw, source, *label in shot["points"]]


def scene_directory(shot):
    return args.cache_png.resolve() if args.cache_png else (output / shot["dossier"]).resolve()


def render_bases():
    ranges = {}
    for shot in plan["plans"]:
        if "points" not in shot:
            continue
        points = scene_points(shot)
        first = points[0][1]
        last = points[-1][1] + int(points[-1][1] == points[-2][1])
        directory = scene_directory(shot)
        if directory in ranges:
            earlier, lo, hi = ranges[directory]
            if (earlier["scene"], earlier.get("style")) != (shot["scene"], shot.get("style")):
                raise ValueError(f"Plusieurs scènes ou styles partagent {directory}.")
            first, last = min(first, lo), max(last, hi)
        ranges[directory] = (shot, first, last)
    for directory, (shot, first, last) in ranges.items():
        render_source(shot, directory, first, last)


def animated_source(shot):
    directory = scene_directory(shot)
    overlays = []
    if args.cache_png:
        for patch in shot.get("mise_a_jour", []):
            a, b = [round(t * fps) for t in patch["plage"]]
            updated = output / patch["dossier"]
            render_source(shot, updated, a, b)
            overlays.append((a, b, updated))
    return dict(scene=shot["scene"], base=directory, overlays=overlays)


def video_plan():
    clips = []

    def add(start, end, source_in, source_out, name, source):
        if start == end:
            return
        if end < start or start != (clips[-1]["end"] if clips else 0):
            raise ValueError(f"Rupture au début de {name}")
        clips.append(dict(start=start, end=end, source_in=source_in, source_out=source_out,
                          label=name, **source))

    for shot in plan["plans"]:
        if "vide" in shot:
            start, end = map(voice_time, shot["vide"])
            add(start, end, None, None, shot["nom"], dict(scene=None, base=None, overlays=()))
            continue
        if "image" in shot:
            start, end = map(voice_time, shot["plage"])
            source = dict(scene="image", base=None, overlays=(), image=shot["image"], zoom=shot["zoom"])
            add(start, end, 0, end - start, shot["nom"], source)
            continue
        points = scene_points(shot)
        source = animated_source(shot)

        def image(index):
            return source_image(source, index)

        for (start, a, name), (end, b, _) in zip(points, points[1:]):
            if start >= end or a > b:
                raise ValueError(f"Repères non croissants pour {name}")
            extra = (end - start) - (b - a)
            if a == b or extra <= 0:
                add(start, end, a, b, name, source)
            else:
                still = calm_frame(image, a, b)
                pause = start + still - a
                add(start, pause, a, still, name, source)
                add(pause, pause + extra, still, still, f"Arrêt · {name}", source)
                add(pause + extra, end, still, b, name, source)
    if clips[-1]["end"] != duration:
        raise ValueError("La fin de l’image doit correspondre à la fin de la voix.")
    return clips


def source_image(item, index):
    directory = next((path for a, b, path in item["overlays"] if a <= index < b), item["base"])
    return directory / f"frame_{index:06}.png"


def saved_video_plan():
    suffix = args.plan.stem.removeprefix("Plan-")
    saved = json.loads((montages / f"Calage-{suffix}.json").read_text(encoding="utf-8"))
    audio = [dict(source_in=a, source_out=b, start=pos) for pos, _, a, b in voice]
    if (saved["fps"], saved["sequence_frames"], saved["audio"]) != (fps, duration, audio):
        raise ValueError("Le calage enregistré ne correspond plus aux coupes voix.")

    clips = saved["video"]
    transferred = xml.parse(montages / plan["xml"]).findall("sequence/media/video/track/clipitem")
    timing = [(item["start"], item["end"], item["start"], item["end"])
              for item in clips if item["scene"] is not None]
    if [bounds(clip) for clip in transferred] != timing:
        raise ValueError("Les coupes image du XML et du calage enregistré diffèrent.")

    cursor = index = 0
    for shot in plan["plans"]:
        if "vide" in shot:
            start, end = map(voice_time, shot["vide"])
            source = dict(scene=None, base=None, overlays=())
        elif "image" in shot:
            start, end = map(voice_time, shot["plage"])
            source = dict(scene="image", base=None, overlays=(), image=shot["image"], zoom=shot["zoom"])
        else:
            points = scene_points(shot)
            start, end = points[0][0], points[-1][0]
            source = animated_source(shot)

        if start != cursor:
            raise ValueError(f"Rupture au début de {shot['nom']}.")
        while cursor < end:
            item = clips[index]
            if item["start"] != cursor or not cursor < item["end"] <= end or item["scene"] != source["scene"]:
                raise ValueError(f"Le plan et le calage ne correspondent pas pour {shot['nom']}.")
            clips[index] = item | source
            cursor = item["end"]
            index += 1
    if cursor != duration or index != len(clips):
        raise ValueError("La fin du calage enregistré ne correspond pas à la fin de la voix.")
    return clips


def encode_still(encoder_input, item, frame_width, frame_height):
    duration_frames = item["end"] - item["start"]
    first, last = item["zoom"]
    zoom = f"{first}+({last}-{first})*on/{max(1, duration_frames - 1)}"
    # Oversample before zooming so a small crop change stays smooth at 25 i/s.
    crop_width, crop_height = 2 * frame_width, 2 * frame_height
    filters = (
        f"scale={crop_width}:{crop_height}:force_original_aspect_ratio=increase:flags=lanczos,"
        f"crop={crop_width}:{crop_height}:0:0,"
        f"zoompan=z='{zoom}':x=0:y=0:d={duration_frames}:s={frame_width}x{frame_height}:fps={fps}"
    )
    encoder_input.flush()
    subprocess.run([
        "ffmpeg", "-v", "error", "-nostdin", "-i", str(project / item["image"]), "-vf", filters,
        "-frames:v", str(duration_frames), "-threads", "1", "-c:v", "png", "-pix_fmt", "rgba",
        "-f", "image2pipe", "pipe:1",
    ], stdout=encoder_input, check=True)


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
    format_path = "media/video/format/samplecharacteristics"
    frame_width = int(sequence.findtext(f"{format_path}/width"))
    frame_height = int(sequence.findtext(f"{format_path}/height"))
    placeholder = None
    if any(item["scene"] is None for item in clips):
        # Keep frame offsets continuous while Premiere leaves the track empty.
        placeholder = subprocess.check_output([
            "ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"color=black:s={frame_width}x{frame_height}",
            "-frames:v", "1", "-threads", "1", "-c:v", "png", "-pix_fmt", "rgba",
            "-f", "image2pipe", "pipe:1",
        ])
    previous = None
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for item in clips:
            width = item["end"] - item["start"]
            if item["scene"] is None:
                for _ in range(width):
                    encoder.stdin.write(placeholder)
                continue
            if "image" in item:
                encode_still(encoder.stdin, item, frame_width, frame_height)
                continue
            source_width = item["source_out"] - item["source_in"]
            for offset in range(width):
                index = item["source_in"] + offset * source_width // width
                path = source_image(item, index)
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
    visible_clips = (item for item in clips if item["scene"] is not None)
    for index, item in enumerate(visible_clips, 1):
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
        item["hold"] = item["scene"] is not None and item["source_in"] == item["source_out"]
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


if __name__ == "__main__":
    render_bases()
    clips = saved_video_plan() if args.calage_enregistre else video_plan()
    encode_media(clips)
    if not args.calage_enregistre:
        write_xml(clips)
        write_metadata(clips)
        preview()
    visible_count = sum(item["scene"] is not None for item in clips)
    print(f"{plan['nom']} | {duration / fps:.2f} s | {len(voice)} coupes audio | {visible_count} clips vidéo")
