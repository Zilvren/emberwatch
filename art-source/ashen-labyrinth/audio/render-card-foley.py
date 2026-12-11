"""Cut the draw and discard card foley for Ashen Labyrinth from a real book page-turn recording.

Run on demand (outside ordinary Pink builds):
    python art-source/ashen-labyrinth/audio/render-card-foley.py

Source: "Book Page Flip" by aunrea on Freesound (sound 485954), licence CC0 1.0 (public domain,
commercial use allowed, no attribution required). The file under source/ is the mono 16-bit 44.1 kHz
decode of the recording's 192 kbps MP3 preview. The original WAV upload may replace it under the same
file name for a slightly cleaner result.

Two single page turns are trimmed from it, each one swelling for about 0.15 s and then falling:
    draw     28.57 - 28.79 s -> assets/resources/audio/draw-cards.wav     (keeps its Cocos .meta UUID)
    discard  35.08 - 35.30 s -> assets/resources/audio/discard-cards.wav (creates its .meta once)
Both get a gentle high roll-off so they sit in the ashen mix, a 70 Hz rumble filter and short fades.
The draw clip is rolled off a little harder (corner 4 kHz, strength 1.2: about -1.4 dB at 5 kHz and -4 dB at
10 kHz) because the user found it still a touch bright next to the discard; the discard keeps the corner at
5 kHz and strength 1.0 (about -3 dB at 5 kHz, -7 dB at 10 kHz). Requires numpy only.
"""
from __future__ import annotations

import json
import math
import uuid
import wave
from pathlib import Path

import numpy as np

SR = 44100
AUDIO = Path(__file__).resolve().parents[3] / "assets" / "resources" / "audio"
SOURCE = Path(__file__).resolve().parent / "source" / "book-page-flip-485954.wav"
RUMBLE_HZ = 70.0
PEAK = 0.53
TAKES = {
    # (file name, start s, end s, roll-off corner Hz, roll-off strength)
    "draw": ("draw-cards", 28.57, 28.79, 4000.0, 1.2),
    "discard": ("discard-cards", 35.08, 35.30, 5000.0, 1.0),
}
META = {
    "ver": "1.0.0",
    "importer": "audio-clip",
    "imported": True,
    "files": [".json", ".wav"],
    "subMetas": {},
    "userData": {"downloadMode": 0},
}


def read_mono(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as source:
        assert source.getsampwidth() == 2, "expected a 16-bit PCM source"
        samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2").astype(np.float64) / 32767.0
    return samples.reshape(-1, source.getnchannels()).mean(axis=1)


def write_stereo(path: Path, mono: np.ndarray) -> None:
    pcm = np.rint(np.clip(np.column_stack((mono, mono)), -0.98, 0.98) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as target:
        target.setnchannels(2)
        target.setsampwidth(2)
        target.setframerate(SR)
        target.writeframes(pcm.tobytes())


def ensure_meta(wav: Path) -> bool:
    meta = wav.with_name(wav.name + ".meta")
    if meta.exists():
        return False
    meta.write_text(json.dumps({**META, "uuid": str(uuid.uuid4())}, indent=2) + "\n", encoding="utf-8")
    return True


def cut(source: np.ndarray, start: float, end: float, corner: float, strength: float) -> np.ndarray:
    """Trim one page turn with a little air around it, remove rumble, soften both ends."""
    clip = source[int((start - 0.015) * SR):int((end + 0.045) * SR)].copy()
    hz = np.maximum(np.fft.rfftfreq(len(clip), 1.0 / SR), 1.0)
    response = 1.0 / np.sqrt(1.0 + (RUMBLE_HZ / hz) ** 4)
    response /= (1.0 + (hz / corner) ** 2) ** (strength / 2.0)
    response[0] = 0.0
    clip = np.fft.irfft(np.fft.rfft(clip) * response, n=len(clip))
    t = np.arange(len(clip)) / SR
    clip *= np.clip(t / 0.005, 0.0, 1.0)
    clip *= np.clip((len(clip) / SR - t) / 0.03, 0.0, 1.0) ** 1.5
    return clip * (PEAK / (float(np.max(np.abs(clip))) + 1e-12))


def main() -> None:
    source = read_mono(SOURCE)
    for voice, (name, start, end, corner, strength) in TAKES.items():
        wav = AUDIO / f"{name}.wav"
        clip = cut(source, start, end, corner, strength)
        write_stereo(wav, clip)
        spectrum = np.abs(np.fft.rfft(clip)) ** 2
        hz = np.fft.rfftfreq(len(clip), 1.0 / SR)
        centroid = float(np.sum(hz * spectrum) / (np.sum(spectrum) + 1e-12))
        created = ensure_meta(wav)
        print(
            f"Wrote {wav} ({len(clip) / SR:.3f}s, peak={20 * math.log10(float(np.max(np.abs(clip)))):.2f} dBFS, "
            f"centroid={centroid:.0f} Hz){' and created its .meta' if created else ''}"
        )


if __name__ == "__main__":
    main()
