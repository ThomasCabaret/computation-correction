import argparse
import json
import subprocess
from pathlib import Path
from xml.etree import ElementTree as xml

root = Path(__file__).resolve().parents[1]
project = root.parent
montages = root / "montages"
xml_archive = montages / "Toom-Montage-Premiere.xml"
parser = argparse.ArgumentParser(description="Régénérer le média calé de Toom et son XML Premiere.")
parser.add_argument("images", type=Path, nargs="?", help="Export PNG complet de Toom à 25 i/s.")
parser.add_argument("--sortie", type=Path, default=project / "output" / "montage" / "toom")
parser.add_argument("--xml-seulement", action="store_true", help="Relier un média calé déjà rendu.")
args = parser.parse_args()
if args.images is None and not args.xml_seulement:
    parser.error("Indiquer le dossier des PNG ou utiliser --xml-seulement.")
output_directory = args.sortie.resolve()
output_directory.mkdir(parents=True, exist_ok=True)

timeline = json.loads((montages / "Calage-Toom.json").read_text(encoding="utf-8"))
video = timeline["video"]
fps = timeline["fps"]
start = video[0]["start"]
end = video[-1]["end"]
duration = end - start
media_path = output_directory / "Toom-cale-25ips.mp4"

# This is the same frame selection as the approved review preview, at full resolution.
def make_media():
    png_directory = args.images.resolve()
    render = json.loads((png_directory / "render.json").read_text(encoding="utf-8"))
    last_frame = max(max(item["source_in"], item["source_out"] - 1) for item in video)
    if (
        render["scene"] != "toom-partie-1" or render["fps"] != fps or render["firstFrame"] != 0
        or render["lastFrameExclusive"] <= last_frame or (render["width"], render["height"]) != (1920, 1080)
    ):
        raise ValueError(f"Indiquer l’export complet de Toom en 1080p à {fps} i/s.")
    command = [
        "ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "image2pipe", "-vcodec", "png",
        "-framerate", str(fps), "-i", "pipe:0",
        "-vf", "scale=out_color_matrix=bt709,format=yuv420p",
        "-c:v", "libx264", "-threads", "5", "-preset", "fast", "-crf", "14",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-movflags", "+faststart", str(media_path),
    ]
    latest = None
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for item in video:
            target_frames = item["end"] - item["start"]
            source_frames = item["source_out"] - item["source_in"]
            for offset in range(target_frames):
                number = item["source_in"] + offset * source_frames // target_frames
                if number != latest:
                    frame = (png_directory / f"frame_{number:06}.png").read_bytes()
                    latest = number
                encoder.stdin.write(frame)
        encoder.stdin.close()
        if encoder.wait() != 0:
            raise RuntimeError("Échec du rendu vidéo recalé.")


def build_xml():
    document = xml.parse(xml_archive)
    sequence = document.getroot().find("sequence")
    sequence.find("name").text = "0168 – Toom · montage conforme à l’aperçu"
    sequence.set("id", "sequence-toom-conformee")
    clips = sequence.findall("media/video/track/clipitem")
    for index, (clip, item) in enumerate(zip(clips, video, strict=True), 1):
        bounds = [int(clip.findtext(field)) for field in ("start", "end", "in", "out")]
        if bounds != [item["start"], item["end"], item["start"] - start, item["end"] - start]:
            raise ValueError(f"Clip {index} : points de coupe incohérents avec le calage.")
    if sequence.findall(".//effect[effectid='timeremap']"):
        raise ValueError("Le montage conforme doit rester à vitesse native.")
    for file in document.findall(".//file/pathurl"):
        filename = file.text.rsplit("/", 1)[-1]
        source = media_path if filename == media_path.name else project / "media" / "clean" / filename
        file.text = source.as_uri().replace("file:///", "file://localhost/")
    xml.indent(document, space="  ")
    output = output_directory / xml_archive.name
    output.write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'
        + xml.tostring(document.getroot(), encoding="unicode") + "\n", encoding="utf-8",
    )


if __name__ == "__main__":
    if not args.xml_seulement:
        make_media()
    media = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=avg_frame_rate,nb_frames,width,height", "-of", "json", str(media_path),
    ]))["streams"][0]
    if (media["avg_frame_rate"], int(media["nb_frames"]), media["width"], media["height"]) != (
        f"{fps}/1", duration, 1920, 1080,
    ):
        raise ValueError("Le média calé ne correspond pas au XML 1080p.")
    build_xml()
    print(f"{duration} images à {fps} i/s, {len(video)} clips à 100 %.")
