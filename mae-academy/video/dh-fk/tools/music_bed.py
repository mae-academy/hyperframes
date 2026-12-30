#!/usr/bin/env python3
"""Lays a finished music track under the film's sound track, with the level ridden by the narration and the scenes.

usage: tools/music_bed.py <track.mp3|wav>     then: tools/add_music.sh bed
  base      BASE LUFS under speech (voice is -16 LUFS); DENSE dB lower on equation and matrix passages
  lifts     opening, title card, ending and the pauses at scene changes; short breaths inside a scene stay at base
  ramps     about 1.2 s up and 0.6 s down, and the music is already down when the next word starts
Output: assets/audio/master_mix_bed.wav, qa/music_bed.json. Voice-over and effects are only read, never changed."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfiltfilt, resample_poly
TRACK = os.path.abspath(sys.argv[1]); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SR, BASE, DENSE, LIFT = 48000, -38.0, -2.0, dict(scene=5.0, title=6.0, end=8.0)
db = lambda x: 10 ** (x / 20); lufs = lambda x: pyln.Meter(SR).integrated_loudness(x)
mix, sr = sf.read("assets/audio/master_mix.wav"); assert sr == SR; N = len(mix); DUR = N / SR
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", TRACK, "-t", str(DUR), "-ar", str(SR), "-ac", "2", "-f", "f32le", "-"], check=True, capture_output=True).stdout
bed = np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float); assert len(bed) >= N - 10, "the track is shorter than the film"
bed = np.pad(bed, ((0, max(0, N - len(bed))), (0, 0)))[:N]; src = lufs(bed)
words = [(w["t0"], w["t1"]) for w in json.load(open("assets/audio/timeline_sync.json"))["words"]]; cuts = json.load(open("qa/sfx_events.json"))["cuts"]
pauses = [(a[1], b[0]) for a, b in zip(words, words[1:]) if b[0] - a[1] >= .9]
lifts = [(-9.0, words[0][0], "title")] + [(a, b, "title" if abs(a - 8.49) < .3 or abs(a - 16.32) < .3 else "scene") for a, b in pauses if any(a - .3 <= c <= b + .3 for c in cuts) or b - a >= 1.45] + [(words[-1][1], DUR + 9, "end")]
D = lambda a, b, k: (a + SH[k] / 60, b + SH[k] / 60)  # written on the V3.5 clock, moved with their scenes
SH = json.load(open("assets/audio/timeline_sync.json"))["shift_frames"]
dense = [D(63.45, 102.75, "S3"), D(314.5, 320.0, "S8"), D(326.9, 340.0, "S9"), D(347.5, 353.3, "S9"), D(358.4, 370.2, "S10"), D(373.7, 378.6, "S10")]  # parameters, matrices, proofs
f = 200; T = np.arange(int(DUR * f) + 2) / f; g = np.zeros(len(T)); ease = lambda x: .5 - .5 * np.cos(np.pi * np.clip(x, 0, 1))
for a, b in dense: g = np.minimum(g, DENSE * ease((T - a + .8) / .8) * ease((b + .8 - T) / .8))
for a, b, k in lifts:  # rises from just before the last word ends, is back down as the next word starts
    up, dn = min(1.2, (b - a) * .75 + .25), min(.6, (b - a) * .45); shape = ease((T - a + .25) / up) * ease((b + .05 - T) / dn); top = LIFT[k]
    g = g * (1 - shape) + top * shape
gain = (BASE - src) + np.interp(np.arange(N) / SR, T, g)
fade = np.clip(np.arange(N) / (2 * SR), 0, 1) ** .7 * ease((DUR - .02 - np.arange(N) / SR) / 1.6)  # the last word ends 1.3 s before the picture does
bed = bed * (db(gain) * fade)[:, None]
talk = np.zeros(N)
for a, b in words: talk[int(a * SR):int(b * SR)] = 1
talk_s = np.interp(np.arange(N) / SR, T, np.convolve(talk[np.minimum((T * SR).astype(int), N - 1)], np.hanning(121) / np.hanning(121).sum(), "same"))
presence = sosfiltfilt(butter(1, [1000, 3800], "band", fs=SR, output="sos"), bed, axis=0); bed = bed - (1 - db(-4)) * talk_s[:, None] * presence  # room for consonants
out = mix + bed; tp = lambda x: 20 * np.log10(max(np.abs(resample_poly(x[:, i], 4, 1)).max() for i in (0, 1))); q = -16 - lufs(out); q = min(q, -1.5 - tp(out)); out *= db(q); bed *= db(q)
sf.write("assets/audio/master_mix_bed.wav", out, SR, subtype="PCM_24")
m = talk > 0; p = np.zeros(N, bool)
for a, b, _ in lifts[1:-1]: p[int((a + .4) * SR):int((b - .35) * SR)] = True
r = lambda x, s: 10 * np.log10((x[s] ** 2).mean() + 1e-12); step = np.abs(np.diff(gain[::SR // 20])).max()
rep = dict(track=os.path.basename(TRACK), track_lufs=round(src, 2), gain_under_speech_db=round(BASE - src, 1), amplitude_percent_under_speech=round(100 * db(BASE - src), 1), amplitude_percent_lifted=round(100 * db(BASE - src + LIFT["scene"]), 1),
    lifts=len(lifts), speech_minus_music_db=round(r(mix * db(q), m) - r(bed, m), 1), music_lift_minus_speech_db=round(r(bed, p) - r(bed, m), 1), fastest_ride_db_per_50ms=round(step, 2), lufs=round(lufs(out), 2), true_peak_dbtp=round(tp(out), 2), samples=N)
json.dump(rep, open("qa/music_bed.json", "w"), indent=1); print(json.dumps(rep))
