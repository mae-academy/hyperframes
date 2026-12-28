#!/usr/bin/env python3
"""Sparse soft cues only (no bed, no voice, no sweep, no periodic tick): three damped wood knocks + one low soft note pair at the answer.
Level by gain only, peak -9 dBFS, so a trending track added in the app stays on top. Writes assets/sfx.wav (48 kHz)."""
import pathlib, wave
import numpy as np
SR, DUR = 48000, 13.0
root = pathlib.Path(__file__).resolve().parents[1]
out = np.zeros(int(SR * DUR))
def hit(t0, f0, tau, gain, ratios=((1, 1.0), (2.4, 0.35))):
    k = int(SR * min(6 * tau, DUR - t0)); tt = np.arange(k) / SR
    s = sum(a * np.sin(2 * np.pi * f0 * m * tt) * np.exp(-tt / (tau / m)) for m, a in ratios)
    s *= (0.5 - 0.5 * np.cos(np.pi * np.minimum(1, tt / 0.012))) * np.minimum(1, (k / SR - tt) / 0.05)
    i = int(SR * t0); out[i:i + k] += gain * s
hit(0.00, 196.0, 0.12, 0.8)                       # opening
# the 200 ms loop first leaves its lane (y < -1 or > 3): time taken from the exact solution, mapped to video time
import math
def y(t, Td=0.2, K=10):
    return sum((-1) ** (n + 1) * (K * (t - n * Td)) ** n / math.factorial(n) for n in range(1, int(t / Td) + 1))
ts = next(i * 1e-3 for i in range(1400) if y(i * 1e-3) < -0.9)
hit(ts / 1.4 * 10.2, 147.0, 0.16, 0.9)
hit(10.30, 392.0, 0.45, 0.6, ((1, 1.0), (2, 0.2)))  # answer: G4 + D5
hit(10.42, 587.33, 0.45, 0.45, ((1, 1.0), (2, 0.15)))
out *= 10 ** (-9 / 20) / np.max(np.abs(out))
with wave.open(str(root / "assets" / "sfx.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype("<i2").tobytes())
print(f"sfx.wav ok, 200 ms curve first swings far below zero at sim {ts:.3f} s")
