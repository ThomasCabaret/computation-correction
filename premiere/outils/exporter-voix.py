import argparse
import csv
import json
import wave
from pathlib import Path
from xml.etree import ElementTree as xml

root = Path(__file__).resolve().parents[1]
project = root.parent
montages = root / "montages"
parser = argparse.ArgumentParser(description="Générer le prémontage audio importable dans Premiere.")
parser.add_argument("--sortie", type=Path, default=montages)
output_directory = parser.parse_args().sortie.resolve()
output_directory.mkdir(parents=True, exist_ok=True)
fps = 25
sample_rate = 48000
samples_per_frame = sample_rate // fps
plan = json.loads((montages / "Coupes-Voix.json").read_text(encoding="utf-8"))


def frame(seconds):
    return round(seconds * fps)


def timecode(value):
    seconds, remainder = divmod(value, fps)
    minutes, seconds = divmod(seconds, 60)
    return f"{minutes:02}:{seconds:02}:{remainder:02}"


def segments(section, source_duration):
    start, end = [frame(t) for t in section["range"]]
    if not 0 <= start < end <= source_duration:
        raise ValueError(f"{section['name']} : limites de la prise invalides.")
    edits = [(frame(a), frame(b), None) for a, b, _ in section.get("cuts", [])]
    edits.extend(
        (frame(a), frame(b), (frame(c), frame(d)))
        for a, b, c, d, _ in section.get("replacements", [])
    )
    clips = []
    cursor = start
    position = 0
    for left, right, replacement in sorted(edits):
        if not cursor <= left < right <= end:
            raise ValueError(f"{section['name']} : coupes superposées ou hors prise.")
        if cursor < left:
            clips.append((cursor, left, position))
            position += left - cursor
        if replacement is not None:
            a, b = replacement
            if not 0 <= a < b <= source_duration:
                raise ValueError("Le raccord cite un passage hors du WAV.")
            clips.append((a, b, position))
            position += b - a
        cursor = right
    if cursor < end:
        clips.append((cursor, end, position))
        position += end - cursor
    return clips, position


def node(parent, tag, value=None, **attributes):
    item = xml.SubElement(parent, tag, attributes)
    if value is not None:
        item.text = str(value)
    return item


def rate(parent):
    meta = node(parent, "rate")
    node(meta, "timebase", fps)
    node(meta, "ntsc", "FALSE")


def audio_format(parent):
    sound = node(parent, "samplecharacteristics")
    node(sound, "depth", 16)
    node(sound, "samplerate", sample_rate)


def set_values(parent, **fields):
    for key, value in fields.items():
        node(parent, key, value)


def add_markers(sequence, clips, markers):
    for seconds, label in markers:
        source = frame(seconds)
        position = next((position + source - a for a, b, position in clips if a <= source < b), None)
        if position is None:
            raise ValueError(f"Repère hors des prises conservées : {label}")
        set_values(node(sequence, "marker"), name=label, **{"in": position, "out": -1})


def add_section(parent, section, source_info, declared):
    key = section["id"]
    take = section["take"]
    source_path, source_duration = source_info[take]
    clips, length = segments(section, source_duration)
    sequence = node(parent, "sequence", id=f"voix-{key}")
    set_values(sequence, name=section["name"], duration=length)
    rate(sequence)
    tc = node(sequence, "timecode")
    rate(tc)
    set_values(tc, string="00:00:00:00", frame=0, displayformat="NDF")
    media = node(sequence, "media")
    image = node(node(node(media, "video"), "format"), "samplecharacteristics")
    rate(image)
    set_values(image, width=1920, height=1080, pixelaspectratio="square",
               anamorphic="FALSE", fielddominance="none")
    audio = node(media, "audio")
    node(audio, "numOutputChannels", 2)
    audio_format(node(audio, "format"))
    for channel in (1, 2):
        track = node(audio, "track", currentExplodedTrackIndex=str(channel - 1),
                     totalExplodedTrackCount="2", premiereTrackType="Stereo")
        for index, (left, right, position) in enumerate(clips, 1):
            item = node(track, "clipitem", id=f"{key}-a{channel}-{index}", premiereChannelType="stereo")
            set_values(item, masterclipid=f"master-{take}", name=source_path.name,
                       enabled="TRUE", duration=source_duration)
            rate(item)
            set_values(item, start=position, end=position + right - left, **{"in": left, "out": right})
            media_file = node(item, "file", id=f"file-{take}")
            if take not in declared:
                declared.add(take)
                set_values(media_file, name=source_path.name,
                           pathurl=source_path.as_uri().replace("file:///", "file://localhost/"))
                rate(media_file)
                node(media_file, "duration", source_duration)
                sound = node(node(media_file, "media"), "audio")
                audio_format(sound)
                node(sound, "channelcount", 2)
            set_values(node(item, "sourcetrack"), mediatype="audio", trackindex=channel)
            for linked in (1, 2):
                set_values(node(item, "link"), linkclipref=f"{key}-a{linked}-{index}",
                           mediatype="audio", trackindex=linked, clipindex=index, groupindex=1)
    add_markers(sequence, clips, section.get("review", []))
    return clips, length


sources = {}
for take, relative in plan["takes"].items():
    source_path = project / relative
    with wave.open(str(source_path), "rb") as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) != (sample_rate, 2, 2):
            raise ValueError(f"Format WAV inattendu : {source_path.name}")
        sources[take] = (source_path, wav.getnframes() // samples_per_frame)

document = xml.Element("xmeml", version="4")
project_item = node(document, "project")
node(project_item, "name", "Épisode calcul fiable – Voix prémontées")
children = node(project_item, "children")
declared = set()
with (output_directory / "Sections.csv").open("w", encoding="utf-8-sig", newline="") as output:
    table = csv.writer(output, delimiter=";")
    table.writerow(["Séquence", "Rush", "Entrée du rush", "Sortie du rush", "Durée montée", "Clips audio"])
    for section in plan["sections"]:
        clips, length = add_section(children, section, sources, declared)
        a, b = section["range"]
        row = [section["name"], section["take"], timecode(frame(a)), timecode(frame(b)), timecode(length), len(clips)]
        table.writerow(row)
        print(*row, sep=" | ")
xml.indent(document, space="  ")
(output_directory / "Voix-Premontage-Premiere.xml").write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'
    + xml.tostring(document, encoding="unicode") + "\n", encoding="utf-8",
)
