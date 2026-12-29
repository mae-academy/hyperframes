#!/usr/bin/env python3
"""Sound pass for the RHP-zero preview: a recorded airliner bed plus effects tied to what is on screen.
Only real CC0 recordings (no synthesized tones, music or voice). Needs ffmpeg, curl, the `sound-effects` skill in
.claude/skills/, and network access to cdn.freesound.org for the first run.

  node stills.mjs preview && python3 make_sfx.py
  -> out/preview_sfx.mp4, out/sound/{report.html,CREDITS.txt}
"""
import array, base64, json, math, pathlib, re, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
SKILL = HERE.parents[1] / ".claude/skills/sound-effects"
OUT = HERE / "out/sound"
SRC, CLIPS = OUT / "src", OUT / "clips"
SR, DUR, XF = 48000, 14.0, 0.6  # XF: tail-into-head crossfade so the bed loops without a click
TARGET_LUFS, CEILING = -16.0, -4.0

# Freesound recordings, each page showing Creative Commons 0 on 2026-12-29
FS = {
    "cabin": (585510, "itinerantmonk108", "Mono 737 cabin noise at 10k feet",
              "https://cdn.freesound.org/previews/585/585510_2397507-hq.mp3"),
    "pass": (235956, "mffm", "Airliner Flyby", "https://cdn.freesound.org/previews/235/235956_3840145-hq.mp3"),
    "rumble": (828887, "MarioV360", "Boeing 727-223(F) flyby",
               "https://cdn.freesound.org/previews/828/828887_17943094-hq.mp3"),
    "servo": (568479, "ItsThatRoboGuy", "Mechanical Robotic Motor",
              "https://cdn.freesound.org/previews/568/568479_8175042-hq.mp3"),
}


def samples(path, *, start=0.0, length=None, filters=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), "-i", str(path)]
    cmd += ["-t", str(length)] if length else []
    cmd += ["-af", filters] if filters else []
    raw = subprocess.run(cmd + ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return array.array("f", raw)


def source(key):
    sid, *_, url = FS[key]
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


def envelope(keys):
    """Piecewise-linear gain in dB over video time -> per-sample linear gain."""
    out = []
    for (t0, g0), (t1, g1) in zip(keys, keys[1:]):
        n = round(t1 * SR) - round(t0 * SR)
        out += [10 ** ((g0 + (g1 - g0) * k / n) / 20) for k in range(n)]
    return out


# the bed follows the camera distance: louder at the tail close-up, ducked before the reveal, far in the wide shot
BED_KEYS = [(0, 0), (2.8, 0), (3.9, 3), (6.7, 3), (7.4, 0), (9.6, 0), (10.0, -9), (10.1, -3), (10.5, -6),
            (12.5, -6), (13.4, 0), (14, 0)]


def main():
    for d in (SRC, CLIPS):
        d.mkdir(parents=True, exist_ok=True)
    man = json.loads((SKILL / "sfx/manifest.json").read_text())
    kit = {e["category"]: e for e in man["default_kit"] if e.get("file")}
    n = int(DUR * SR)
    bed, fx, placed = [0.0] * n, [0.0] * n, []

    def put(track, a, t, gain_db, *, kind, desc, name, meta):
        g, i0 = 10 ** (gain_db / 20), round(t * SR)
        for k, v in enumerate(a[: n - i0]):
            track[i0 + k] += g * v
        clip = CLIPS / f"{len(placed):02d}-{name}.ogg"  # exactly what was used, for the report's play button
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

    def kit_meta(cat):
        e = kit[cat]
        return e["file"], e["source_url"], e["license"], e["credit"]

    env = envelope(BED_KEYS)
    for key, start, filt, gain, desc in [
        ("cabin", 5.6, "highpass=f=170", -20, "airliner bed: 737 airflow and engines"),
        ("rumble", 16.0, "lowpass=f=220,lowpass=f=220", -33, "engine rumble under the bed (below 220 Hz)"),
    ]:
        a = [v * g for v, g in zip(loop_bed(samples(source(key), start=start, length=DUR + XF, filters=filt)), env)]
        put(bed, a, 0.0, gain, kind="bed", desc=desc, name=key, meta=fs_meta(key))

    # one airliner pass per big camera move, cut around the recording's loudest 1.6 s
    full = samples(source("pass"))
    step, win = SR // 10, int(1.6 * SR)
    i = max(range(0, len(full) - win, step), key=lambda k: sum(v * v for v in full[k:k + win]))
    flyby = fade(full[i:i + win], 0.6, 0.7)
    top = max(map(abs, flyby))
    flyby = [v / top for v in flyby]
    for t, gain, desc in [(2.7, -11, "camera flies to the tail"), (9.3, -15, "camera pulls back"),
                          (12.4, -12, "camera returns to the opening view")]:
        put(fx, flyby, t, gain, kind="pass", desc=desc, name="pass", meta=fs_meta("pass"))

    impact, pop, click = (trim_onset(samples(SKILL / "sfx" / kit[c]["file"])) for c in ("impact", "pop", "click"))
    servo = fade(trim_onset(samples(source("servo"), filters="lowpass=f=5000"))[: int(0.35 * SR)], 0.005, 0.08)
    chime = samples(source("cabin"), start=3.44, length=1.0,
                    filters="bandpass=f=670:width_type=h:w=70,bandpass=f=670:width_type=h:w=70")
    chime = fade(trim_onset(chime), 0.0, 0.25)
    for t, a, gain, kind, desc, meta in [
        (1.4, impact, -9, "impact", "bottom of the dip, -0.17 m", kit_meta("impact")),
        (3.9, servo, -14, "servo", "elevator deflects 10 deg", fs_meta("servo")),
        (4.2, impact, -8, "impact", "tail down-force arrow", kit_meta("impact")),
        (7.0, pop, -7, "pop", "wing lift arrow", kit_meta("pop")),
        (8.3, click, -7, "click", "path starts curving up", kit_meta("click")),
        (10.1, impact, -2, "impact", "reveal: right-half-plane zero", kit_meta("impact")),
        (11.1, pop, -6, "pop", "zero lands on the s-plane", kit_meta("pop")),
        (11.6, chime, -11, "chime", "cabin chime on the closing question", fs_meta("cabin")),
    ]:
        put(fx, a, t, gain, kind=kind, desc=desc, name=kind, meta=meta)

    mix = array.array("f", (b + e for b, e in zip(bed, fx)))
    (OUT / "mix.f32").write_bytes(mix.tobytes())
    after = OUT / "after.mp4"

    def measure():
        log = subprocess.run(["ffmpeg", "-nostats", "-i", str(after), "-af", "ebur128=peak=true", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        return (float(re.findall(r"I:\s+([-\d.]+) LUFS", log)[-1]),
                float(re.findall(r"Peak:\s+([-\d.]+) dBFS", log)[-1]))

    gain, limit = 0.0, 10 ** ((CEILING - 1.0) / 20)  # sample limit 1 dB under the true-peak ceiling
    for _ in range(8):
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(HERE / "out/preview.mp4"), "-f", "f32le", "-ar", str(SR),
                        "-ac", "1", "-i", str(OUT / "mix.f32"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-af", f"volume={gain}dB,alimiter=limit={limit}:level=false:latency=true,aresample={SR}",
                        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(after)], check=True)
        lufs, peak = measure()
        if abs(lufs - TARGET_LUFS) <= 0.5 and peak < CEILING:
            break
        if peak >= CEILING:
            limit *= 0.9
        gain += TARGET_LUFS - lufs

    # sync: effect onsets on the effects stem, then the encoded file's offset against the mix around the reveal
    worst = 0.0
    for c in (c for c in placed if c["type"] not in ("bed", "pass")):
        lo = round(c["t"] * SR)
        seg = fx[lo - 480: lo + 4800]
        ref = max(map(abs, fx[lo: lo + 4800]))
        before = max(map(abs, fx[lo - 480: lo]))
        onset = next(i for i, v in enumerate(seg) if abs(v) > max(ref * 0.1, before * 1.5)) - 480
        worst = max(worst, abs(onset) / SR)
    enc = samples(after)
    a0, w = round(10.1 * SR), 2400
    lag = max(range(-960, 961), key=lambda d: sum(mix[a0 + k] * enc[a0 + k + d] for k in range(0, w, 2)))
    print(f"{lufs:.1f} LUFS integrated, true peak {peak:.1f} dBFS, gain {gain:+.1f} dB")
    print(f"effect onsets within {worst * 1000:.0f} ms of their frame; encoded audio offset {lag / SR * 1000:+.1f} ms")

    sys.dont_write_bytecode = True  # a __pycache__ inside the skill breaks the repo's skill mirror check
    sys.path.insert(0, str(SKILL / "scripts"))
    import report
    report.write(str(OUT), placed, str(after), lufs, peak)

    def inline(m):  # self-contained report: video and clips still play after download
        f = (OUT / m.group(1)).resolve()
        kind = "video/mp4" if f.suffix == ".mp4" else "audio/ogg"
        return f'src="data:{kind};base64,{base64.b64encode(f.read_bytes()).decode()}"'

    page = (OUT / "report.html").read_text()
    (OUT / "report.html").write_text(re.sub(r'src="([^"#]+\.(?:mp4|ogg))"', inline, page))
    (OUT / "CREDITS.txt").write_text("Sound effects (all CC0)\n" + "\n".join(dict.fromkeys(c["credit"] for c in placed)) + "\n")
    shutil.copy(after, HERE / "out/preview_sfx.mp4")


if __name__ == "__main__":
    main()
