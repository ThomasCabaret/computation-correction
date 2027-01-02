import filecmp
import json
import re
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d


ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "media"
CLEAN = MEDIA / "clean"
BACKUP = MEDIA / "sauvegarde-voix-avant-gain"
RATE = 48000
FRAME_BYTES = 4
TARGET = -16.0
CEILING = -3.0
BLOCK_SECONDS = 0.1
WINDOW = np.hanning(51)
WINDOW /= WINDOW.sum()


def pcm_info(path):
    with wave.open(str(path), "rb") as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (
            RATE, 2, 2, "NONE",
        ):
            raise ValueError(f"WAV PCM stéréo 16 bits / 48 kHz attendu : {path.name}")
        frame_count = wav.getnframes()
    with path.open("rb") as wav:
        header = wav.read(12)
        if header[:4] != b"RIFF" or header[8:] != b"WAVE":
            raise ValueError(f"En-tête WAV inattendu : {path.name}")
        while chunk := wav.read(8):
            name, size = struct.unpack("<4sI", chunk)
            if name == b"data":
                if size != frame_count * FRAME_BYTES or wav.tell() + size > path.stat().st_size:
                    raise ValueError(f"Bloc audio incomplet : {path.name}")
                return wav.tell(), frame_count
            wav.seek(size + (size & 1), 1)
    raise ValueError(f"Bloc audio introuvable : {path.name}")


def measure(path, get_envelope=False):
    filters = "ebur128=peak=true"
    if get_envelope:
        filters += ":metadata=1,ametadata=mode=print:key=lavfi.r128.M:file=-"
    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-i", str(path),
         "-af", filters, "-f", "null", "NUL"],
        capture_output=True, encoding="utf-8", errors="replace", check=True,
    )
    summary = result.stderr.rsplit("Summary:", 1)[-1]
    stats = {
        "lufs": float(re.search(r"(?m)^\s*I:\s+(-?[\d.]+) LUFS", summary)[1]),
        "range_lu": float(re.search(r"(?m)^\s*LRA:\s+(-?[\d.]+) LU", summary)[1]),
        "true_peak_db": float(re.search(r"(?m)^\s*Peak:\s+(-?[\d.]+) dBFS", summary)[1]),
    }
    if not get_envelope:
        return stats
    levels = np.array(re.findall(r"(?m)^lavfi\.r128\.M=(-?[\d.]+)$", result.stdout), dtype=float)
    return stats, levels


def estimate_level(levels, integrated):
    # Ignore silence in the gain detector while still processing the whole waveform.
    active = levels >= max(-38, integrated - 11)
    power = np.where(active, 10 ** (levels / 10), 0)
    counts = np.convolve(active.astype(float), WINDOW, mode="same")
    energy = np.convolve(power, WINDOW, mode="same")
    valid = counts > 0.12
    if not valid.any():
        raise ValueError("Aucun niveau de voix détectable.")
    bins = np.arange(len(levels))
    smoothed = np.interp(bins, bins[valid], 10 * np.log10(energy[valid] / counts[valid]))
    return gaussian_filter1d(smoothed, sigma=6)


def render(source, dest, level, target, limit):
    offset, frames = pcm_info(source)
    signal = np.memmap(source, dtype="<i2", mode="r", offset=offset, shape=(frames, 2))
    times = (np.arange(len(level)) - 1) * BLOCK_SECONDS
    gain_db = np.clip(target - level, -3, 10)
    threshold = 10 ** (limit / 20)
    limiter = f"alimiter=limit={threshold:.10f}:attack=5:release=65:level=false:latency=true"
    command = [
        "ffmpeg", "-v", "error", "-nostdin", "-f", "f32le", "-ar", str(RATE),
        "-ac", "2", "-i", "pipe:0", "-af", limiter, "-c:a", "pcm_s16le", "-f", "s16le", "pipe:1",
    ]
    peak_events = 0
    with tempfile.TemporaryFile(dir=dest.parent) as pcm:
        with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=pcm) as encoder:
            for start in range(0, frames, RATE):
                end = min(start + RATE, frames)
                applied_db = np.interp(np.arange(start, end) / RATE, times, gain_db)
                samples = signal[start:end].astype(np.float32)
                samples *= (10 ** (applied_db / 20) / 32768).astype(np.float32)[:, None]
                peak_events += np.count_nonzero(np.any(np.abs(samples) > threshold, axis=1))
                encoder.stdin.write(samples.tobytes())
            encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError(f"Échec du limiteur : {source.name}")
        if pcm.tell() != frames * FRAME_BYTES:
            raise ValueError(f"Le traitement a changé le nombre d’échantillons : {source.name}")
        shutil.copy2(source, dest)
        pcm.seek(0)
        with dest.open("r+b") as wav:
            wav.seek(offset)
            shutil.copyfileobj(pcm, wav)
    if pcm_info(dest) != (offset, frames) or dest.stat().st_size != source.stat().st_size:
        raise ValueError(f"Structure WAV modifiée : {source.name}")
    return {
        "gain_median_db": round(float(np.median(gain_db)), 2),
        "over_limiter_threshold_percent": round(100 * peak_events / frames, 4),
        "frames": frames,
    }


def main():
    paths = sorted(CLEAN.glob("TASCAM_*.wav"))
    if len(paths) != 4:
        raise ValueError("Quatre WAV nettoyés attendus.")
    for path in paths:
        pcm_info(path)
    BACKUP.mkdir()
    for path in paths:
        saved = BACKUP / path.name
        shutil.copy2(path, saved)
        if not filecmp.cmp(path, saved, shallow=False):
            raise RuntimeError(f"Copie de sauvegarde non vérifiée : {path.name}")
    print(f"Sauvegarde vérifiée : {BACKUP}", flush=True)

    report = []
    with tempfile.TemporaryDirectory(prefix="traitement-voix-", dir=MEDIA) as directory:
        stage = Path(directory)
        for path in paths:
            saved, dest = BACKUP / path.name, stage / path.name
            before, levels = measure(saved, get_envelope=True)
            level = estimate_level(levels, before["lufs"])
            target, limit = TARGET, CEILING - 0.2
            for _ in range(4):
                rendition = render(saved, dest, level, target, limit)
                after = measure(dest)
                if after["true_peak_db"] <= CEILING and abs(after["lufs"] - TARGET) <= 0.6:
                    break
                if after["true_peak_db"] > CEILING:
                    limit -= after["true_peak_db"] - CEILING + 0.15
                target += TARGET - after["lufs"]
            else:
                raise RuntimeError(f"Niveau de sortie hors cible : {path.name} {after}")
            report.append({"wav": path.name, "avant": before, "apres": after, **rendition})
            print(f"{path.name[:11]} : {before['lufs']:.1f} -> {after['lufs']:.1f} LUFS, "
                  f"crête vraie {after['true_peak_db']:.1f} dBTP", flush=True)

        for path in paths:
            if not filecmp.cmp(path, BACKUP / path.name, shallow=False):
                raise RuntimeError(f"Le WAV a été modifié pendant le traitement : {path.name}")
        replaced = []
        try:
            for path in paths:
                (stage / path.name).replace(path)
                replaced.append(path)
        except OSError:
            for path in replaced:
                rollback = stage / path.name
                shutil.copy2(BACKUP / path.name, rollback)
                rollback.replace(path)
            raise

    (BACKUP / "Mesures.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Les quatre WAV traités sont à leurs chemins d’origine.", flush=True)


if __name__ == "__main__":
    main()
