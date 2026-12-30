#!/usr/bin/env python3
"""Gemini multimodal audit = SECOND examiner (code checks in tools/ + math/ stay the primary gate).
Usage: python scripts/gemini_qa.py audio|scene|final <file> [--scene N] [--model NAME]
Strict JSON verdict: {score, passed, critical_errors:[{timestamp, issue, fix}]}; pass = score>={NEED[a.gate]} and no critical errors.
Fix loop (max 4 per gate) is driven by the caller: re-run after fixes; exit code 0=passed, 1=failed, 2=pending (no key/network).
Never use Gemini for sync/clicks/frame geometry: video is sampled at VIDEO_FPS (raised below), audio at ~1 kbps mono."""
import argparse, json, os, sys, time, pathlib
HERE = pathlib.Path(__file__).resolve().parent.parent
PDF = os.environ.get("DHFK_SCRIPT_PDF", "/root/.claude/uploads/9b6279f2-9f51-57e7-a9d3-367bef8dfdb4/c373f264-DH_parameters_and_forward_kinematics_video_script.pdf")
VIDEO_FPS = 5
INVARIANTS = """INVARIANTS (violation = critical error):
- Modified DH (Abu Hammour Ch.3): parameters a_{i-1}, alpha_{i-1}, d_i, theta_i; never a bare a/alpha/d/theta label.
- Axis colours: X blue #2563EB, Y red #DC2626, Z green #16A34A, on every frame/diagram.
- Frame isolation: the pair under discussion 100% opacity, other links and frames ~25% (intended). Triads of other frames that share the same origin are removed on purpose.
- Camera snaps (diamond): true orthographic, inside the silent window; View A on +X0 (Z0 up, Y0 right); View B Top/Bottom/Left per script table. In View A a_{i-1} is along the line of sight, in View B d_i is; these are marked with the circled-dot symbol.
- Errata fixed ON PURPOSE (the film is right where it differs from the handout): PUMA r11=(c4c5c6-s4s6) with s23 s5 c6; SCARA frame {4} right-handed; PUMA {5} has Y5 pointing down.
- Scene 10: SCARA p=(0.433,0.650,0.250), phi=135 deg; PUMA p=(-0.3,2.0,0.1), X6=+Z0, Y6=+X0, Z6=+Y0.
- V3.5 (approved, intended): all mathematics is typeset in KaTeX (serif italic) inside Poppins text; persistent MAE logo badge top right from 00:17 with short glass pulses; title card shows the real book cover "Robotics Manipulators, First Edition" with the lockup "MAE Academy x Prof. Zaer S. Abu Hammour", repeated in the closing 3 s; very quiet sound effects (air swells, muted ticks, servo texture, three marimba notes) under the voice. Captions paraphrase the narration on purpose. Scene 10 is a 50/50 split: Path 1 matrix left, Path 2 robot right. The locked target in Scene 9 is green.
- V4 (requested by the professor, intended; right where it differs from the attached PDF): the V4 SCRIPT below replaces the PDF wording and order. Clip #5 is re-recorded and describes frame {i-1} (Z_{i-1} on joint axis i-1, X_{i-1} toward axis i). The zero-pose block comes after the general derivation (Scene 3) and immediately before Scene 4, labelled "SPECIAL CASE - FOR DEMONSTRATION (PLANAR)". Scene 3 shows a ghosted next axis Z_{i+1} to justify the direction of X_i. Scene 6 keeps View A until d_1 = L_1 has been spoken. Scene 10 shows its numeric inputs; the PUMA card of Scene 9 states that its entries are corrected from handout p.26.
- Visual design (V3, approved; do not ask for the older layout in the PDF): light full-bleed 1920x1080 3D stage #F8FAFC with a perspective ground grid, floating glass cards that appear when narrated, no sidebar, Poppins captions centred at the bottom with the spoken phrase in amber, camera-mode pill top-left only for A/B/C views and perspective returns, vertical wipe between scenes. Numbers and colours in the captions follow the narration."""
sys.path.insert(0, str(HERE / "script"))
from vo_script import BLOCKS
V4 = "V4 SCRIPT (authoritative narration, in order; markers |, ||, diamond are pauses):\n" + "\n".join(f"[{s} {n}] {t}" for s, n, t in BLOCKS)
SCHEMA = {"type": "object", "properties": {"score": {"type": "integer"}, "passed": {"type": "boolean"},
  "critical_errors": {"type": "array", "items": {"type": "object", "properties": {"timestamp": {"type": "string"}, "issue": {"type": "string"}, "fix": {"type": "string"}}, "required": ["timestamp", "issue", "fix"]}}},
  "required": ["score", "passed", "critical_errors"]}
NEED = {"audio": 96, "scene": 97, "final": 97}
GATES = {
 "audio": "You are an examiner of an engineering lecture voice-over. Compare the audio to the attached script. List every wrong, missing or extra word, wrong index/sign (alpha_i-1 vs alpha_i, plus/minus pi over two), mispronounced symbol, rushed or rising-tone zero, audible click/noise. Timestamps mm:ss. The narration was re-edited: listen closely from 00:29 to 01:05 and answer these four checks, reporting any failure as a critical error: (1) the re-recorded lines 00:37 to 00:51 ('Z i minus one lies on joint axis i minus one ... ninety degrees at both ends') sound like the same speaker, microphone, room and loudness as the lines before and after; (2) 'Y i minus one follows the right-hand rule' flows naturally, with no odd hesitation; (3) no click, pop, clipped word or audible splice, also around 03:00 ('five links, four joints'); (4) the order is exactly that of the V4 SCRIPT: common perpendicular, re-recorded lines, four parameters, View A, View B, revolute versus prismatic, 'Assign frames with all joint variables zero', then 'Three R planar'.",
 "scene": "You are an examiner of one scene of an engineering video. Compare video+audio to the matching scene of the attached script and the invariants. Check: displayed text/equations/indices vs script, axis colours, frame isolation, correct view for each diamond snap, DH table row/cell highlighted when the matching parameter is spoken (approximate only), arcs/dimensions drawn on the stated quantity, nothing overlapping or cut off.",
 "final": "You are the final examiner of the complete engineering video. Check every scene against the attached script and the invariants, continuity between scenes, ending, and that visuals never contradict narration.",
}
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("gate", choices=GATES); ap.add_argument("file"); ap.add_argument("--scene", default=""); ap.add_argument("--model", default=os.environ.get("GEMINI_MODEL", ""))
    a = ap.parse_args()
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "proxy-injected"   # a network secret may inject the real header
    try:
        from google import genai; from google.genai import types
        c = genai.Client(api_key=key)
        names = [m.name for m in c.models.list()]
    except Exception as e:
        print(json.dumps({"status": "pending", "reason": f"Gemini unreachable or key missing: {type(e).__name__}: {str(e)[:160]}"})); return 2
    model = a.model or "gemini-3.8-flash"   # newest stable generateContent model offered by the API (it recommends this one); override with --model/GEMINI_MODEL
    def up(p):
        f = c.files.upload(file=str(p))
        while f.state and f.state.name == "PROCESSING": time.sleep(3); f = c.files.get(name=f.name)
        return f
    parts = [up(PDF), up(a.file)]
    prompt = f"{GATES[a.gate]}\nScene filter: {a.scene or 'all'}\n{INVARIANTS}\n{V4}\nReturn ONLY JSON per schema. passed=true only if score>={NEED[a.gate]} and critical_errors is empty. Do not judge frame-accurate sync, clicks or pixel geometry (you cannot see them at your sampling rate)."
    cfg = types.GenerateContentConfig(response_mime_type="application/json", response_schema=SCHEMA, temperature=0)
    if a.gate != "audio":
        parts[1] = types.Part(file_data=types.FileData(file_uri=parts[1].uri, mime_type=parts[1].mime_type), video_metadata=types.VideoMetadata(fps=VIDEO_FPS))
    r = None; errs = []
    for m in dict.fromkeys([model, "gemini-3.7-flash", "gemini-3.6-flash"] if not a.model else [model]):
        for attempt in range(4):
            try: r = c.models.generate_content(model=m, contents=[*parts, prompt], config=cfg); model = m; break
            except Exception as e:
                errs.append(f"{m}: {str(e)[:90]}")
                if "PerDay" in str(e): break   # daily quota: retrying only burns requests
                if "503" in str(e) or "429" in str(e): time.sleep(20 * (attempt + 1)); continue
                break
        if r: break
    if r is None: print(json.dumps({"status": "pending", "reason": "Gemini call failed", "errors": errs[-4:]})); return 2
    v = json.loads(r.text); v["passed"] = bool(v["score"] >= NEED[a.gate] and not v["critical_errors"]); v["model"] = model; v["gate"] = a.gate
    out = HERE / "qa" / f"gemini_{a.gate}_{a.scene or 'all'}.json"; out.parent.mkdir(exist_ok=True); out.write_text(json.dumps(v, indent=1, ensure_ascii=False))
    print(json.dumps(v, indent=1, ensure_ascii=False)); return 0 if v["passed"] else 1
if __name__ == "__main__": sys.exit(main())
