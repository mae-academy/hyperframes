#!/bin/bash
# usage: tools/verify_master.sh <master.mp4> <mix.wav>   container, loudness, faststart, audio offset and drift against the mix
cd "$(dirname "$0")/.."
ffprobe -v error -show_entries stream=codec_name,profile,level,pix_fmt,width,height,avg_frame_rate,nb_frames,sample_rate,duration -of csv=p=0 "$1"
python3 - "$1" "$2" <<'P'
import sys, json, subprocess, struct, numpy as np, soundfile as sf, pyloudnorm as pyln
f, mix = sys.argv[1:]; b = open(f, "rb").read(4000); i = struct.unpack(">I", b[:4])[0]
print("faststart", b[i+4:i+8] == b"moov")
a = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "2", "-ar", "48000", "-"], capture_output=True).stdout, "<f4").reshape(-1, 2)
m, _ = sf.read(mix); print("LUFS", round(pyln.Meter(48000).integrated_loudness(a.astype(float)), 2), "peak dBFS", round(20*np.log10(np.abs(a).max()), 2))
for t in (5, 45, 130, 260, 385):
    x, y = a[t*48000:t*48000+48000, 0], m[t*48000:t*48000+48000, 0]
    c = np.fft.irfft(np.fft.rfft(x, 1 << 17)*np.conj(np.fft.rfft(y, 1 << 17))); k = int(c.argmax()); k -= (k > 1 << 16) * (1 << 17)
    print(f"lag at {t}s: {k} samples, corr {c.max()/np.sqrt((x**2).sum()*(y**2).sum()):.4f}")
P
