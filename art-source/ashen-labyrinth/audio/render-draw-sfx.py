"""Synthesize the warm, low-rich velvety ash-mist single-card draw sound effect for Ashen Labyrinth.

Run on demand (outside ordinary Pink builds):
    python art-source/ashen-labyrinth/audio/render-draw-sfx.py

Writes a 44.1 kHz 16-bit stereo WAV directly to assets/resources/audio/draw-cards.wav
(preserving its existing Cocos .meta UUID) or to a custom output path passed as argv[1].
"""
from __future__ import annotations

import argparse
import math
import wave
from pathlib import Path

import numpy as np

SR = 44100
DEFAULT_OUTPUT = Path(__file__).resolve().parents[3] / "assets" / "resources" / "audio" / "draw-cards.wav"


def write_wav(path: Path, stereo: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(stereo, -0.98, 0.98)
    pcm = np.rint(clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def band_noise(rng: np.random.Generator, n: int, lo: float, hi: float, tilt_exp: float = 1.05) -> np.ndarray:
    raw = rng.normal(size=n)
    spec = np.fft.rfft(raw)
    hz = np.fft.rfftfreq(n, 1.0 / SR)
    hz_s = np.maximum(hz, 1.0)
    hp = (hz_s / lo) ** 2 / np.sqrt(1.0 + (hz_s / lo) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (hz_s / hi) ** 6)
    tilt = (350.0 / hz_s) ** tilt_exp
    tilt[0] = 0.0
    out = np.fft.irfft(spec * hp * lp * tilt, n=n)
    return out / (np.sqrt(np.mean(out ** 2)) + 1e-9)


def gentle_sweep(x: np.ndarray, f0: float, f1: float, q: float) -> np.ndarray:
    n = len(x)
    y = np.zeros(n, dtype=np.float64)
    t = np.linspace(0.0, 1.0, n)
    freqs = f0 * ((f1 / f0) ** (t ** 0.82))
    x1 = x2 = y1 = y2 = 0.0
    for i in range(n):
        w0 = 2.0 * math.pi * freqs[i] / SR
        alpha = math.sin(w0) / (2.0 * q)
        c = math.cos(w0)
        b0 = alpha
        b2 = -alpha
        a0 = 1.0 + alpha
        a1 = -2.0 * c
        a2 = 1.0 - alpha
        xi = x[i]
        yi = (b0 * xi + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1 = x1, xi
        y2, y1 = y1, yi
        y[i] = yi
    return y / (np.sqrt(np.mean(y ** 2)) + 1e-9)


def shape_stereo(stereo: np.ndarray, hp_hz: float, lp_hz: float, lp_order: int = 6) -> np.ndarray:
    n = len(stereo)
    hz = np.fft.rfftfreq(n, 1.0 / SR)
    hz_s = np.maximum(hz, 1.0)
    hp = (hz_s / hp_hz) ** 2 / np.sqrt(1.0 + (hz_s / hp_hz) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (hz_s / lp_hz) ** lp_order)
    resp = hp * lp
    resp[0] = 0.0
    left = np.fft.irfft(np.fft.rfft(stereo[:, 0]) * resp, n=n)
    right = np.fft.irfft(np.fft.rfft(stereo[:, 1]) * resp, n=n)
    return np.column_stack((left, right))


def synthesize_card_draw(seed: int = 905) -> np.ndarray:
    """Single-card draw foley: warm low air cushion + dark parchment glide + velvet mist exhale (<= 1150 Hz)."""
    rng = np.random.default_rng(seed)
    dur = 0.225
    n = int(SR * dur)
    t = np.arange(n) / SR

    # 1. Lush warm low-end air cushion (95 - 320 Hz): deep velvet air displacement, zero sine beep
    low_env = (np.clip(t / 0.026, 0.0, 1.0) ** 1.35) * np.exp(-np.maximum(0.0, t - 0.026) / 0.056)
    low_c = band_noise(rng, n, 95.0, 320.0, tilt_exp=0.95)
    low_l = (0.78 * low_c + 0.22 * band_noise(rng, n, 95.0, 330.0, 0.95)) * low_env
    low_r = (0.78 * low_c + 0.22 * band_noise(rng, n, 100.0, 310.0, 0.95)) * low_env

    # 2. Warm dark parchment glide (255 -> 680 Hz, broad Q=0.62, soft matte cloth-paper body)
    slide_env = (np.clip(t / 0.020, 0.0, 1.0) ** 1.35) * np.exp(-np.maximum(0.0, t - 0.021) / 0.038)
    s_core = band_noise(rng, n, 200.0, 1050.0, tilt_exp=1.05)
    slide_l = gentle_sweep(
        0.65 * s_core + 0.35 * band_noise(rng, n, 195.0, 1080.0, 1.05), 255.0, 670.0, 0.62
    ) * slide_env
    slide_r = gentle_sweep(
        0.65 * s_core + 0.35 * band_noise(rng, n, 210.0, 1020.0, 1.05), 270.0, 700.0, 0.62
    ) * slide_env

    # 3. Gentle muted tactile card-edge slip (~24ms, warm 420-1050 Hz, zero crisp sibilance)
    slip_env = np.exp(-((t - 0.024) / 0.011) ** 2)
    slip_c = band_noise(rng, n, 420.0, 1050.0, tilt_exp=0.90)
    slip_l = (0.70 * slip_c + 0.30 * band_noise(rng, n, 400.0, 1080.0, 0.90)) * slip_env
    slip_r = (0.70 * slip_c + 0.30 * band_noise(rng, n, 440.0, 1020.0, 0.90)) * slip_env

    # 4. Velvety dark-ash mist bloom (wide stereo breath 340 -> 880 Hz, slow silky exhale)
    mist_env = (np.clip((t - 0.012) / 0.036, 0.0, 1.0) ** 1.2) * np.exp(-np.maximum(0.0, t - 0.046) / 0.068)
    m_core = band_noise(rng, n, 240.0, 1180.0, tilt_exp=1.12)
    mist_l = gentle_sweep(
        0.45 * m_core + 0.55 * band_noise(rng, n, 230.0, 1200.0, 1.12), 340.0, 860.0, 0.72
    ) * mist_env
    mist_r = gentle_sweep(
        0.45 * m_core + 0.55 * band_noise(rng, n, 250.0, 1150.0, 1.12), 360.0, 900.0, 0.72
    ) * mist_env

    left = 0.44 * low_l + 0.38 * slide_l + 0.16 * slip_l + 0.42 * mist_l
    right = 0.44 * low_r + 0.38 * slide_r + 0.16 * slip_r + 0.42 * mist_r

    # Retain warm low body down to 75 Hz and steeply roll off all harsh highs above 1150 Hz
    stereo = shape_stereo(np.column_stack((left, right)), hp_hz=75.0, lp_hz=1150.0, lp_order=6)
    fade_in = np.clip(t / 0.006, 0.0, 1.0) ** 1.2
    fade_out = np.clip((dur - t) / 0.052, 0.0, 1.0) ** 1.8
    stereo *= (fade_in * fade_out)[:, None]

    # Restrained headroom (-5.5 dBFS peak -> 0.53)
    peak = np.max(np.abs(stereo)) + 1e-9
    return stereo * (0.53 / peak)


def main() -> None:
    parser = argparse.ArgumentParser(description="Render warm low-rich misty single-card draw WAV for The end.")
    parser.add_argument("output", nargs="?", type=Path, default=DEFAULT_OUTPUT, help="Target WAV path")
    args = parser.parse_args()
    audio = synthesize_card_draw(seed=905)
    write_wav(args.output, audio)
    rms_db = 20.0 * math.log10(float(np.sqrt(np.mean(audio ** 2))) + 1e-12)
    peak_db = 20.0 * math.log10(float(np.max(np.abs(audio))) + 1e-12)
    print(f"Wrote {args.output} ({len(audio) / SR:.3f}s, peak={peak_db:.2f} dBFS, rms={rms_db:.2f} dBFS)")


if __name__ == "__main__":
    main()
