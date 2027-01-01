import argparse
from dataclasses import asdict
import json
import os
import subprocess
import sys
from pathlib import Path

parser = argparse.ArgumentParser(description="Transcrire localement un WAV français avec repères par mot.")
parser.add_argument("audio", type=Path)
parser.add_argument("--modele", type=Path, required=True, help="Fichiers locaux du modèle Faster Whisper.")
parser.add_argument("--dependances", type=Path, help="Dossier pip --target si les bibliothèques ne sont pas installées.")
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
if args.dependances:
    sys.path.insert(0, str(args.dependances.resolve()))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

from faster_whisper import WhisperModel
import numpy as np

model = WhisperModel(str(args.modele.resolve()), device="cpu", compute_type="int8",
                     cpu_threads=8, local_files_only=True)
pcm = subprocess.check_output([
    "ffmpeg", "-v", "error", "-i", str(args.audio),
    "-map", "0:a:0", "-ac", "1", "-ar", "16000", "-f", "f32le", "-",
])
segments, info = model.transcribe(
    np.frombuffer(pcm, dtype="<f4"), language="fr", word_timestamps=True, beam_size=5,
    vad_filter=True, vad_parameters={"min_silence_duration_ms": 850},
    condition_on_previous_text=False, hotwords="Toom, automate cellulaire, von Neumann, Turing, Shannon",
)
results = []
for segment in segments:
    record = {
        "start": segment.start,
        "end": segment.end,
        "text": segment.text,
        "words": [asdict(word) for word in segment.words],
    }
    results.append(record)
    print(f"{segment.start:7.2f} {segment.end:7.2f} {segment.text}", flush=True)

args.out.parent.mkdir(parents=True, exist_ok=True)
args.out.write_text(json.dumps({
    "source": str(args.audio.resolve()), "duration": info.duration,
    "segments": results,
}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
