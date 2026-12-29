# RHP zero, 3D aircraft: Phase 1 + 2 gates

`hook-master-skill` and `sound-effects` are installed in `.claude/skills/` (gitignored, so a fresh container needs them again).

## Sound (`python3 make_sfx.py`, after `stills.mjs preview` or `final`)

Stereo, driven by `out/track.json` (altitude and camera of every frame). No voice, no music.

- Bed: brighter, higher and louder climbing; darker and lower sinking. Exhaust roar behind the tail, quiet in the wide
  shot. Ducked 5 dB from 3.4 to 5.2 s. Sound design, not physics: real engine pitch would not change with the elevator.
- Cues: falling-pitch whoosh 0.05-1.35, servo and tick 3.4, crossover click-chime 6.9, reveal 9.9, question chime 10.3,
  plus soft impacts, camera whooshes and a rising chime through the climb.
- Master: -14 LUFS, true peak under -1 dBTP, AAC 48 kHz 192 kb/s (this replaces the earlier -16 LUFS target).

| Recording (Freesound)                   | Author           | Licence checked 2026-12-29 |
| --------------------------------------- | ---------------- | -------------------------- |
| 585510 Mono 737 cabin noise at 10k feet | itinerantmonk108 | CC0 on its page            |
| 235956 Airliner Flyby                   | mffm             | CC0 on its page            |
| 828887 Boeing 727-223(F) flyby          | MarioV360        | CC0 on its page            |
| 568479 Mechanical Robotic Motor         | ItsThatRoboGuy   | CC0 on its page            |
| 210220 Rolling Wind                     | ERR0             | CC0 on its page            |
| 879801 Celesta Chime Descending         | Qvantor          | CC0 on its page            |
| 841274 soft_impact3 (skill kit)         | peoplearehappy   | page refused; CC0 per kit  |

Also from the skill library (CC0 per its manifest, pages not re-checked): broomstick whoosh, triangle, notification bell.

## Angles

1. **Paradox (locked):** pull up, and the aircraft goes down first.
2. Edge case: a late landing flare makes you hit harder.
3. Control failure: raise the altitude-loop gain and the autopilot goes unstable.

## Hook gate (`four-failures-check`), current opening

Spoken: none. Text: "Pull up. It drops first." from frame 0. Shot: airliner level on the start-altitude line, "you pull"
arrow at 0.05 s, aircraft sinking along a crimson path to -0.17 m by 1.3 s.

| Failure     | Evidence                                                              | Result     |
| ----------- | --------------------------------------------------------------------- | ---------- |
| Delay       | title at frame 0; the drop is plain by about 0.7 s, not at frame 0    | pass, weak |
| Confusion   | one object on screen; the command has an arrow, the drop has a number | pass       |
| Irrelevance | second person; control theory is not named before 8.6 s               | pass, weak |
| Disinterest | cyan arrow up against a path going down                               | pass       |

## `viewer-panel` (a simulation by the same author who built the reel, not viewer data)

**5/6 STAY.** Who matters most: doom-scroller and niche expert. The level frame 0 (asked for, so the loop is seamless)
means a muted frame 0 no longer shows the drop by itself; the title carries it until the aircraft moves.

| Viewer        | Verdict | Reason tied to the first 3 s                                |
| ------------- | ------- | ----------------------------------------------------------- |
| Doom-scroller | STAY    | arrow shoots up, aircraft goes the other way within 1 s     |
| Sceptic       | STAY    | a specific number, and the x50 exaggeration is printed      |
| Beginner      | STAY    | plain words, no jargon in the hook                          |
| Niche expert  | STAY    | recognises the non-minimum-phase dip and waits for the zero |
| Buyer         | SWIPE   | reads as aviation trivia: nothing says "control" or "exam"  |
| Rival creator | STAY    | opposite arrows on a 3D aircraft, not a pole-zero open      |

`visual-match`: the muted frame shows the command and the drop. `lock-in`: "Why? Watch the tail." at 3 s replaces a bare
"rewind" card, then "To point up, the tail pushes down."

## Beat sheet (14 s, loop)

| t (s)     | Beat                                   | Visual change                                           |
| --------- | -------------------------------------- | ------------------------------------------------------- |
| 0-2.6     | Hook: "Pull up. It drops first."       | level, then dip to -0.17 m at 1.35 s, starts back       |
| 2.6-3.4   | Lock-in: "Why? Watch the tail."        | rewind to t = 0, camera flies to the tail               |
| 3.4-5.2   | "To point up, the tail pushes down."   | elevator 0 to 10 deg, down-force, gamma-dot = L_d d < 0 |
| 5.2-8.6   | "Nose rises. Then the wing wins."      | wing lift grows, bars cross at 6.9 s                    |
| 8.6-13.1  | "That dip is a right-half-plane zero." | h(t), zero at +2.18, question from 10.3 s               |
| 13.1-14.0 | Loop                                   | dissolve to level flight before the next command        |

The open question is answered only in the caption/comments: a stable, causal controller cannot cancel an RHP zero.

## Model

Short-period approximation, illustrative large jet on approach (V = 70 m/s, L_alpha = 0.6, L_delta = 0.07 1/s, Ma = -0.6,
Mq = -0.7, Md = -0.8; `physics.mjs` calls the lift derivatives Za and Zd), elevator step -10 deg. Dip -0.17 m at 0.97 s,
back to start altitude at 1.42 s. These are not data for a specific aircraft. Altitude change in 3D is exaggerated x50
relative to the aircraft's own scale (stated on screen); horizontal distance along the path is compressed to frame the
shot. Pitch and elevator angles are the model's, except a 1.5 deg nose-up emphasis added from 3.9 to 6.9 s.

The path starts to curve up at 0.53 s (L_alpha alpha = -L_delta delta), shown at 6.9 s of video.

Smoothness: the 100 Hz table is interpolated (nearest-sample lookup made slow motion step every 5 frames), and both the
timeline and the camera are averaged over a 0.3 s window so no keyframe stops or kinks. The loop is a dissolve from the
payoff into level flight before the command, so frame 420 is frame 0 without a rewind or a pause.

Run `node verify.mjs`, then:

- `node stills.mjs final && python3 make_sfx.py final` writes `out/final_rhp_zero_1080p30.mp4` (rendered at 2160x3840 and
  filtered to 1080x1920, 30 fps, 2-pass H.264 High 4.1 at 11.5 Mb/s).
- `python3 qa.py <mp4>` checks frame count, timestamps, repeated frames, one-frame jumps or stalls and the loop seam.
- `node stills.mjs preview && python3 make_sfx.py` writes a 540x960 draft.
- `dist/` is also a HyperFrames composition: `hyperframes lint dist` and `check dist` pass. The delivery file is rendered
  by `stills.mjs`, not by `hyperframes render`.

## Look

`aircraft.js` lofted fuselage with painted livery, NACA-section wings and tail, winglets, two turbofans.
`environment.js` dusk sky, procedural cloud deck, image-based lighting. Everything is deterministic (no textures from the network).
