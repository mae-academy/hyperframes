#!/usr/bin/env python3
"""Sound pass for the RHP-zero preview: a recorded airliner bed plus effects tied to what is on screen.
Only real CC0 recordings (no synthesized tones, music or voice). Needs ffmpeg, curl, the `sound-effects` skill in
.claude/skills/, and network access to cdn.freesound.org for the first run.

  node stills.mjs preview && python3 make_sfx.py          (draft)
  node stills.mjs final && python3 make_sfx.py final      (out/final_rhp_zero_1080p30.mp4)
  -> out/preview_sfx.mp4, out/sound/{report.html,CREDITS.txt}
"""
import array, base64, json, math, pathlib, re, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
SKILL = HERE.parents[1] / ".claude/skills/sound-effects"
OUT = HERE / "out/sound"
SRC, CLIPS = OUT / "src", OUT / "clips"
SR, DUR, XF = 48000, 14.0, 0.6  # XF: tail-into-head crossfade so the bed loops without a click
TARGET_LUFS, CEILING = -14.0, -1.3

# Freesound recordings, each page showing Creative Commons 0 on 2026-12-29
FS = {
    "cabin": (585510, "itinerantmonk108", "Mono 737 cabin noise at 10k feet", "585/585510_2397507"),
    "pass": (235956, "mffm", "Airliner Flyby", "235/235956_3840145"),
    "jet": (828887, "MarioV360", "Boeing 727-223(F) flyby", "828/828887_17943094"),
    "wind": (210220, "ERR0", "Rolling Wind - looping", "210/210220_2610425"),
    "celesta": (879801, "Qvantor", "Celesta Chime Descending", "879/879801_19512113"),
    "servo": (568479, "ItsThatRoboGuy", "Mechanical Robotic Motor", "568/568479_8175042"),
}


def samples(path, *, start=0.0, length=None, filters=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), "-i", str(path)]
    cmd += ["-t", str(length)] if length else []
    cmd += ["-af", filters] if filters else []
    raw = subprocess.run(cmd + ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return array.array("f", raw)


def source(key):
    sid, *_, preview = FS[key]
    url = f"https://cdn.freesound.org/previews/{preview}-hq.mp3"
    f = SRC / f"{sid}.mp3"
    if not f.exists():
        subprocess.run(["curl", "-fsSL", "-A", "generic-client/1.0", "-o", str(f), url], check=True)
    return f


def trim_onset(a):
    """Peak-normalise and cut the lead-in (-40 dB), so the hit lands on its frame."""
    top = max(map(abs, a))
    start = next(i for i, v in enumerate(a) if abs(v) > top * 0.01)
    return [v / top for v in a[start:]]


def fade(a, fin, fout):
    n, i, o = len(a), int(fin * SR), int(fout * SR)
    return [v * min(1.0, k / i if i else 1.0, (n - 1 - k) / o if o else 1.0) for k, v in enumerate(a)]


def loop_bed(a):
    """RMS-normalise, then cross-fade what follows second 14 into the head (equal power)."""
    rms = math.sqrt(sum(v * v for v in a) / len(a))
    n, x = int(DUR * SR), int(XF * SR)
    out = [v / rms for v in a[:n]]
    for k in range(x):
        u = k / x * math.pi / 2
        out[k] = out[k] * math.sin(u) + a[n + k] / rms * math.cos(u)
    return out


def flight_track():
    """Per-sample controls from the animation itself (out/track.json: altitude h and camera az/d of every frame)."""
    f = json.loads((HERE / "out/track.json").read_text())
    n, fps = len(f), len(f) / DUR
    dh = [f[k]["h"] - f[k - 1]["h"] for k in range(n)]
    dh = [d if abs(d) < 0.12 else 0.0 for d in dh]  # the loop dissolve is not a dive
    vy = [(dh[k] + dh[(k + 1) % n]) * fps / 2 for k in range(n)]
    vy = [sum(vy[(k + j) % n] for j in range(-5, 6)) / 11 for k in range(n)]  # 0.37 s smoothing, wraps with the loop
    clamp = lambda x: min(1.0, max(0.0, x))
    per_frame = {
        "climb": [math.tanh(v / 0.09) for v in vy],  # -1 sinking ... +1 climbing
        "behind": [clamp(-c["az"] / 38) for c in f],  # camera behind the tail
        "far": [clamp((c["d"] - 45) / 60) for c in f],  # wide shot
        "pan": [max(-1.0, min(1.0, c["az"] / 50)) * 0.45 for c in f],
    }
    total, out = int(DUR * SR), {}
    for key, seq in per_frame.items():
        a = []
        for i in range(total):
            x = i / SR * fps
            k = int(x)
            a.append(seq[k % n] + (seq[(k + 1) % n] - seq[k % n]) * (x - k))
        out[key] = a
    return out


def read_positions(climb):
    """Playback rate 0.86 (sinking) ... 1.14 (climbing), scaled so one video loop is exactly one bed loop."""
    rate = [1 + 0.14 * c for c in climb]
    k = len(rate) / sum(rate)
    pos, p = [], 0.0
    for r in rate:
        pos.append(p)
        p += r * k
    return pos


def resample(loop, pos, offset=0):
    n, out = len(loop), []
    for p in pos:
        p += offset
        i = int(p)
        a = loop[i % n]
        out.append(a + (loop[(i + 1) % n] - a) * (p - i))
    return out


def main():
    for d in (SRC, CLIPS):
        d.mkdir(parents=True, exist_ok=True)
    man = json.loads((SKILL / "sfx/manifest.json").read_text())
    library = {e["file"]: e for e in man["bundled"] + [e for e in man["default_kit"] if e.get("file")]}
    n = int(DUR * SR)
    bed, fx, placed = [[0.0] * n, [0.0] * n], [[0.0] * n, [0.0] * n], []

    def clip_and_log(a, t, *, kind, desc, name, meta):
        clip = CLIPS / f"{len(placed):02d}-{name}.ogg"  # for the report's play button
        peak = max(map(abs, a))
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", str(clip)],
                       input=array.array("f", (v / peak * 0.7 for v in a)).tobytes(), check=True)
        sfx, url, lic, credit = meta
        placed.append({"idx": len(placed), "t": t, "type": kind, "category": kind, "desc": desc, "sfx": sfx,
                       "sfx_path": str(clip), "source_url": url, "license": lic, "credit": credit, "alternatives": []})

    def fs_meta(key):
        sid, who, title, _ = FS[key]
        url = f"https://freesound.org/s/{sid}/"
        return f"freesound {sid}", url, "CC0 1.0", f'"{title}" by {who} ({url}), CC0'

    def lib(file):
        e = library[file]
        meta = (e["file"], e.get("source_url"), e.get("license"), e.get("credit") or e.get("attribution"))
        assert "CC0" in meta[2], file
        return trim_onset(samples(SKILL / "sfx" / file)), meta

    # ---------- the aircraft: one bed whose pitch, tone, level and position follow the flight and the camera
    t = flight_track()
    pos = read_positions(t["climb"])
    climb, behind, far = t["climb"], t["behind"], t["far"]

    def layer(key, start, filters):
        return loop_bed(samples(source(key), start=start, length=DUR + XF, filters=filters))

    cabin = "highpass=f=170"
    voices = {
        "bright": (resample(layer("cabin", 5.6, cabin + ",treble=g=7:f=2000"), pos), -21,
                   [(0.5 + 0.5 * c) * (1 - f) for c, f in zip(climb, far)]),
        "dark": (resample(layer("cabin", 5.6, cabin + ",lowpass=f=600,lowpass=f=600"), pos), -20,
                 [(0.5 - 0.5 * c) * (1 - f) + 0.6 * f for c, f in zip(climb, far)]),
        "exhaust": (resample(layer("jet", 16.0, "highpass=f=120,lowpass=f=4000"), pos), -20,
                    [b * (1 - f) for b, f in zip(behind, far)]),
        "rumble": (resample(layer("jet", 16.0, "lowpass=f=220,lowpass=f=220"), pos), -28, [1.0] * n),
    }
    level = [10 ** ((3.5 * c - 5 * f) / 20) for c, f in zip(climb, far)]  # climbing is louder, wide shot quieter
    for k, a in enumerate(level):
        x = k / SR
        duck = 5 * min(1.0, max(0.0, (x - 3.2) / 0.2), max(0.0, (5.4 - x) / 0.2))  # tail close-up
        duck += 8 * max(0.0, 1 - abs(x - 9.8) / 0.3)  # breath before the reveal
        level[k] = a * 10 ** (-duck / 20)
    pan = [(math.cos((p + 1) * math.pi / 4) * 1.414, math.sin((p + 1) * math.pi / 4) * 1.414) for p in t["pan"]]
    for name, (audio, gain, weight) in voices.items():
        g = 10 ** (gain / 20)
        for k in range(n):
            v = audio[k] * weight[k] * level[k] * g
            bed[0][k] += v * pan[k][0]
            bed[1][k] += v * pan[k][1]
    for name, desc in (("cabin", "engine and airflow: brighter and higher climbing, darker and lower sinking"),
                       ("jet", "exhaust roar when the camera is behind the tail, plus low rumble")):
        clip_and_log(samples(source(name), start=5.6 if name == "cabin" else 16.0, length=4.0), 0.0,
                     kind="bed", desc=desc, name=name, meta=fs_meta(name))

    # wind: a different part in each ear, louder the faster the altitude changes
    wind = layer("wind", 2.0, "highpass=f=250,lowpass=f=5000")
    for ch, off in ((0, 0), (1, 7 * SR)):
        a = resample(wind, pos, off)
        for k in range(n):
            bed[ch][k] += a[k] * 10 ** (-29 / 20) * (0.45 + 1.1 * abs(climb[k]) + 0.4 * behind[k])
    clip_and_log(samples(source("wind"), start=2.0, length=4.0), 0.0, kind="bed",
                 desc="wind, rising with the rate of climb or sink", name="wind", meta=fs_meta("wind"))

    # ---------- light effects on visible events (no pops or clicks)
    full = samples(source("pass"))
    step, win = SR // 10, int(1.6 * SR)
    i = max(range(0, len(full) - win, step), key=lambda k: sum(v * v for v in full[k:k + win]))
    flyby = fade(full[i:i + win], 0.6, 0.7)
    flyby = [v / max(map(abs, flyby)) for v in flyby]
    whoosh = lib("transition/fs-816262-broomstick-whoosh-3-quiet-okm1.ogg")
    impact = lib("kit/impact.ogg")
    triangle = lib("ding/fs-349504-triangle-open-04.ogg")
    triangle = fade(triangle[0][: int(1.1 * SR)], 0.0, 0.8), triangle[1]  # its long ring reads as a whistle
    bell = lib("ding/fs-571513-soft-notifications-bell-ding-d.ogg")
    celesta = trim_onset(samples(source("celesta")))
    rising = fade(celesta[::-1], 0.05, 0.02)  # the descending chime played backwards rises with the climb
    # the dip: a whoosh whose pitch falls from 1.25x to 0.6x while the aircraft sinks (0.05-1.35 s)
    air, drop, p = samples(source("wind"), start=2.0, length=2.0, filters="highpass=f=200,lowpass=f=3500"), [], 0.0
    for k in range(int(1.3 * SR)):
        u = k / (1.3 * SR)
        i = int(p)
        drop.append((air[i] + (air[i + 1] - air[i]) * (p - i)) * math.sin(math.pi * u) ** 0.7)
        p += 1.25 - 0.65 * u
    drop = [v / max(map(abs, drop)) for v in drop]
    tick = lib("kit/tick.ogg")
    servo = fade(trim_onset(samples(source("servo"), filters="lowpass=f=5000"))[: int(0.55 * SR)], 0.005, 0.1)
    chime = samples(source("cabin"), start=3.44, length=1.4,
                    filters="bandpass=f=670:width_type=h:w=70,bandpass=f=670:width_type=h:w=70")
    chime = fade(trim_onset(chime), 0.0, 0.5)
    climb_end = 8.6 - len(rising) / SR
    for when, a, meta, gain, (p0, p1), kind, desc in [
        (0.05, drop, fs_meta("wind"), -9, (0, 0), "drop", "falling-pitch whoosh as the aircraft dips"),
        (1.35, impact[0], impact[1], -12, (0, 0), "impact", "bottom of the dip"),
        (2.6, flyby, fs_meta("pass"), -16, (0.7, -0.7), "pass", "rewind, camera swings to the tail"),
        (3.4, servo, fs_meta("servo"), -13, (-0.3, -0.3), "servo", "elevator deflects 0 to 10 deg"),
        (3.4, tick[0], tick[1], -17, (-0.3, -0.3), "tick", "hydraulic tick"),
        (3.85, impact[0], impact[1], -12, (-0.3, -0.3), "impact", "tail down-force arrow"),
        (5.2, whoosh[0], whoosh[1], -11, (-0.7, 0.5), "whoosh", "camera pulls out"),
        (climb_end, rising, fs_meta("celesta"), -19, (-0.4, 0.4), "celesta-up", "rising chime through the climb"),
        (6.9, tick[0], tick[1], -9, (0, 0), "tick", "crossover: wing beats tail (click)"),
        (6.9, bell[0], bell[1], -9, (0, 0), "bell", "crossover: wing beats tail (chime)"),
        (8.6, whoosh[0], whoosh[1], -12, (0.5, -0.5), "whoosh", "camera pulls back"),
        (9.9, impact[0], impact[1], -5, (0, 0), "impact", "reveal: the zeros land on the s-plane"),
        (9.9, triangle[0], triangle[1], -13, (0, 0), "triangle", "reveal shimmer"),
        (10.3, chime, fs_meta("cabin"), -6, (0, 0), "chime", "resonant chime on the question"),
        (13.1, flyby, fs_meta("pass"), -17, (-0.7, 0.7), "pass", "glide back to level flight"),
    ]:
        g, i0, m = 10 ** (gain / 20), round(when * SR), len(a)
        for k in range(min(m, n - i0)):
            p = p0 + (p1 - p0) * k / m
            fx[0][i0 + k] += g * a[k] * math.cos((p + 1) * math.pi / 4) * 1.414
            fx[1][i0 + k] += g * a[k] * math.sin((p + 1) * math.pi / 4) * 1.414
        clip_and_log(a, round(when, 3), kind=kind, desc=desc, name=kind, meta=meta)

    mix = array.array("f", (bed[ch][k] + fx[ch][k] for k in range(n) for ch in (0, 1)))
    (OUT / "mix.f32").write_bytes(mix.tobytes())
    (OUT / "bed.f32").write_bytes(array.array("f", (bed[ch][k] for k in range(n) for ch in (0, 1))).tobytes())
    after = OUT / "after.mp4"
    final = sys.argv[1:] == ["final"]
    video = HERE / "out/preview.mp4"
    if final:  # delivery encode of the picture: 2-pass x264 High@4.1 at 10 Mbps
        video = OUT / "video.mp4"
        x264 = ["ffmpeg", "-y", "-v", "error", "-i", str(HERE / "out/master.mp4"), "-an", "-c:v", "libx264",
                "-preset", "slower", "-profile:v", "high", "-level", "4.1", "-pix_fmt", "yuv420p", "-b:v", "11500k",
                "-maxrate", "12M", "-bufsize", "20M", "-colorspace", "bt709", "-color_primaries", "bt709",
                "-color_trc", "bt709", "-color_range", "tv", "-passlogfile", str(OUT / "x264")]
        subprocess.run([*x264, "-pass", "1", "-f", "null", "-"], check=True)
        subprocess.run([*x264, "-pass", "2", str(video)], check=True)

    def measure():
        log = subprocess.run(["ffmpeg", "-nostats", "-i", str(after), "-af", "ebur128=peak=true", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        return (float(re.findall(r"I:\s+([-\d.]+) LUFS", log)[-1]),
                float(re.findall(r"Peak:\s+([-\d.]+) dBFS", log)[-1]))

    gain, limit = 0.0, 10 ** ((CEILING - 1.0) / 20)  # sample limit 1 dB under the true-peak ceiling
    for _ in range(8):
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(video), "-f", "f32le", "-ar", str(SR),
                        "-ac", "2", "-i", str(OUT / "mix.f32"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-af", f"volume={gain}dB,alimiter=limit={limit}:level=false:latency=true,aresample={SR}",
                        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(after)], check=True)
        lufs, peak = measure()
        if abs(lufs - TARGET_LUFS) <= 0.5 and peak < CEILING:
            break
        if peak >= CEILING:
            limit *= 0.9
        gain += TARGET_LUFS - lufs

    # sync: onsets of the sharp hits on the effects stem, then the encoded file's offset against the mix at the reveal
    mono = [fx[0][k] + fx[1][k] for k in range(n)]
    worst = 0.0
    for c in (c for c in placed if c["type"] in ("impact", "servo", "chime")):
        lo = round(c["t"] * SR)
        ref = max(map(abs, mono[lo: lo + 4800]))
        before = max(map(abs, mono[lo - 480: lo]))
        onset = next(i for i, v in enumerate(mono[lo - 480: lo + 4800]) if abs(v) > max(ref * 0.1, before * 1.3)) - 480
        worst = max(worst, abs(onset) / SR)
    enc = samples(after)
    a0, w = round(9.9 * SR), 2400
    ref = [(mix[2 * (a0 + k)] + mix[2 * (a0 + k) + 1]) / 2 for k in range(w)]
    lag = max(range(-960, 961), key=lambda d: sum(ref[k] * enc[a0 + k + d] for k in range(0, w, 2)))
    print(f"{lufs:.1f} LUFS integrated, true peak {peak:.1f} dBFS, gain {gain:+.1f} dB")
    print(f"effect onsets within {worst * 1000:.0f} ms of their frame; encoded audio offset {lag / SR * 1000:+.1f} ms")

    sys.dont_write_bytecode = True  # a __pycache__ inside the skill breaks the repo's skill mirror check
    sys.path.insert(0, str(SKILL / "scripts"))
    import report
    shown = after
    if final:  # a small copy inside the report keeps it light
        shown = OUT / "proxy.mp4"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(after), "-vf", "scale=540:960", "-c:a", "copy",
                        str(shown)], check=True)
    report.write(str(OUT), placed, str(shown), lufs, peak)

    def inline(m):  # self-contained report: video and clips still play after download
        f = (OUT / m.group(1)).resolve()
        kind = "video/mp4" if f.suffix == ".mp4" else "audio/ogg"
        return f'src="data:{kind};base64,{base64.b64encode(f.read_bytes()).decode()}"'

    page = (OUT / "report.html").read_text()
    (OUT / "report.html").write_text(re.sub(r'src="([^"#]+\.(?:mp4|ogg))"', inline, page))
    (OUT / "CREDITS.txt").write_text("Sound effects (all CC0)\n" + "\n".join(dict.fromkeys(c["credit"] for c in placed)) + "\n")
    shutil.copy(after, HERE / ("out/final_rhp_zero_1080p30.mp4" if final else "out/preview_sfx.mp4"))


if __name__ == "__main__":
    main()
