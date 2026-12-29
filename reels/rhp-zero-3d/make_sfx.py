#!/usr/bin/env python3
"""Sound pass for the RHP-zero preview: a few soft CC0 one-shots from the `sound-effects` skill.
No music, voice, whoosh, riser or ticking (reel plan). Needs ffmpeg and the skill in .claude/skills/.

  node stills.mjs preview && python3 make_sfx.py
  -> out/preview_sfx.mp4, out/sound/{report.html,CREDITS.txt}
Swap a sound: save report.html's swaps.json next to this file and run again.
"""
import array, base64, json, math, pathlib, re, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
SKILL = HERE.parents[1] / ".claude/skills/sound-effects"
OUT = HERE / "out/sound"
SR, DUR, PEAK_DB = 48000, 14.0, -4.5  # peak ceiling: the skill asks for a true peak below -4 dBFS

# (video time s, category, gain dB, what happens on that frame); times are whole frames at 30 fps
CUES = [
    (0.0, "pop", -8, "hook on screen"),
    (1.4, "impact", -8, "bottom of the dip, -0.17 m"),
    (3.0, "click", -8, "Why? Watch the tail."),
    (4.2, "impact", -6, "tail down-force arrow"),
    (7.0, "pop", -7, "wing lift arrow"),
    (8.3, "click", -6, "path starts curving up"),
    (10.1, "impact", 0, "reveal: right-half-plane zero"),
    (11.1, "pop", -5, "zero lands on the s-plane"),
    (11.6, "click", -8, "closing question"),
]


def decode(path):
    """Mono float samples, trimmed to the onset (-40 dB re file peak) so the hit lands on its frame."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    a = array.array("f", raw)
    top = max(map(abs, a))
    start = next(i for i, v in enumerate(a) if abs(v) > top * 0.01)
    return [v / top for v in a[start:]]


def main():
    man = json.loads((SKILL / "sfx/manifest.json").read_text())
    kit = {e["category"]: e for e in man["default_kit"] if e.get("file")}
    library = {e["file"]: e for e in [*man["bundled"], *kit.values()]}
    swaps_file = HERE / "swaps.json"
    swaps = json.loads(swaps_file.read_text()) if swaps_file.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)

    mix = [0.0] * int(SR * DUR)
    placed = []
    for idx, (t, cat, gain, desc) in enumerate(CUES):
        same = [e for e in man["bundled"] if e["category"] == cat and e["file"] != kit[cat]["file"]]
        want = swaps.get(str(idx))
        entry = same[0] if want == "auto" else library.get(want, kit[cat])
        path = SKILL / "sfx" / entry["file"]
        if "CC0" not in entry.get("license", ""):
            sys.exit(f"not CC0: {entry['file']} ({entry.get('license')})")
        g, i0 = 10 ** (gain / 20), round(t * SR)
        for k, v in enumerate(decode(path)[: len(mix) - i0]):
            mix[i0 + k] += g * v
        placed.append({
            "idx": idx, "t": t, "type": cat, "category": cat, "desc": desc,
            "sfx": entry["file"], "sfx_path": str(path),
            "source_url": entry.get("source_url"), "license": entry.get("license"),
            "credit": entry.get("credit") or entry.get("attribution"),
            "alternatives": [{"id": e["file"], "play": str(SKILL / "sfx" / e["file"]), "source_url": e.get("source_url"),
                              "license": e.get("license"), "label": e.get("title") or pathlib.Path(e["file"]).stem}
                             for e in same[:3]],
        })

    scale = 10 ** (PEAK_DB / 20) / max(map(abs, mix))
    pcm = array.array("f", (v * scale for v in mix))
    (OUT / "mix.f32").write_bytes(pcm.tobytes())
    after = OUT / "after.mp4"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(HERE / "out/preview.mp4"), "-f", "f32le", "-ar", str(SR), "-ac", "1",
                    "-i", str(OUT / "mix.f32"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-movflags", "+faststart", str(after)], check=True)

    # everything is measured on the exported MP4
    log = subprocess.run(["ffmpeg", "-nostats", "-i", str(after), "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    lufs = float(re.findall(r"I:\s+([-\d.]+) LUFS", log)[-1])
    peak = float(re.findall(r"Peak:\s+([-\d.]+) dBFS", log)[-1])
    out = array.array("f", subprocess.run(["ffmpeg", "-v", "error", "-i", str(after), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                                          capture_output=True, check=True).stdout)
    worst = 0.0
    for t, *_ in CUES:
        lo = max(0, round((t - 0.05) * SR))
        win = out[lo: round((t + 0.15) * SR)]
        top = max(map(abs, win))
        onset = (lo + next(i for i, v in enumerate(win) if abs(v) > top * 0.1)) / SR
        worst = max(worst, abs(onset - t))
        print(f"cue {t:5.2f} s  onset {onset:6.3f} s  ({(onset - t) * 1000:+4.0f} ms)")
    print(f"{lufs:.1f} LUFS integrated, true peak {peak:.1f} dBFS, worst sync error {worst * 1000:.0f} ms (1 frame = 33 ms)")

    # the skill's swap report, made self-contained so it still plays after download
    sys.dont_write_bytecode = True  # a __pycache__ inside the skill breaks the repo's skill mirror check
    sys.path.insert(0, str(SKILL / "scripts"))
    import report
    report.write(str(OUT), placed, str(after), lufs, peak)
    page = (OUT / "report.html").read_text()

    def inline(m):
        f = (OUT / m.group(1)).resolve()
        kind = "video/mp4" if f.suffix == ".mp4" else "audio/ogg"
        return f'src="data:{kind};base64,{base64.b64encode(f.read_bytes()).decode()}"'

    (OUT / "report.html").write_text(re.sub(r'src="([^"#]+\.(?:mp4|ogg))"', inline, page))
    (OUT / "CREDITS.txt").write_text("Sound effects\n" + "\n".join(dict.fromkeys(str(c["credit"]) for c in placed)) + "\n")
    shutil.copy(after, HERE / "out/preview_sfx.mp4")


if __name__ == "__main__":
    main()
