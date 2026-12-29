# RHP zero, 3D aircraft: Phase 1 + 2 gates

`hook-master-skill` and `sound-effects` are installed in `.claude/skills/` (gitignored, so a fresh container needs them again).

## Sound (`python3 make_sfx.py`, after the preview)

Rejected so far: soft one-shots (not an aircraft, "bubble" pops), then a static bed (no effects, sound never changes).
Current pass, stereo, driven by `out/track.json` (altitude and camera of every frame):

- Bed: climbing is brighter, higher (+14 % playback rate) and louder; sinking is darker and lower (-14 %). Exhaust roar
  when the camera is behind the tail, muffled and quiet in the wide shot, pan follows the camera angle, wind grows with the
  rate of climb or sink. This is sound design: real engine pitch would not change, the elevator does not change thrust.
- Light effects: descending chime while it sinks, the same chime reversed through the climb, whooshes on camera moves,
  soft impacts, triangle, bell, servo, cabin chime. No pops or clicks.
- Measured on the bed: spectral centroid 0.9 kHz sinking, 2.1 kHz climbing, 0.4 kHz wide shot. On the MP4: about
  -16 LUFS, true peak under -4 dBFS. Needs `cdn.freesound.org` allowed.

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

Spoken: none. Text: "Pull up. It drops first." Shot: airliner sinking below a fixed start-altitude line, blue "you pull" arrow.

| Failure     | Evidence                                                 | Result     |
| ----------- | -------------------------------------------------------- | ---------- |
| Delay       | subject and paradox at frame 0, already below the line   | pass       |
| Confusion   | "It" is the only object on screen; the command has arrow | pass       |
| Irrelevance | second person; control theory is not named before 10 s   | pass, weak |
| Disinterest | blue arrow up against red drop                           | pass       |

## `viewer-panel` (a simulation by the same author who built the reel, not viewer data)

First version: **4/6, failed** (the doom-scroller swiped: the camera followed the aircraft, so the line seemed to rise).
Current version: **5/6 STAY**. Who matters most: doom-scroller and niche expert.

| Viewer        | Verdict | Reason tied to the first 3 s                                   |
| ------------- | ------- | -------------------------------------------------------------- |
| Doom-scroller | STAY    | arrow says up, aircraft sinks under a still line               |
| Sceptic       | STAY    | a specific number, and the x40 exaggeration is printed         |
| Beginner      | STAY    | plain words, no jargon in the hook                             |
| Niche expert  | STAY    | recognises the non-minimum-phase dip and waits for the zero    |
| Buyer         | SWIPE   | reads as aviation trivia: nothing says "control" or "exam"     |
| Rival creator | STAY    | opposite arrows on a 3D aircraft, not the usual pole-zero open |

`visual-match`: the muted frame shows the command and the drop. `lock-in`: "Why? Watch the tail." at 3 s replaces a bare
"rewind" card, then "To point up, the tail pushes down."

## Beat sheet (14 s, loop)

| t (s)   | Beat                                   | Visual change                                      |
| ------- | -------------------------------------- | -------------------------------------------------- |
| 0-3     | Hook: "Pull up. It drops first."       | dip deepens to -0.17 m at 1.4 s, then starts back  |
| 3-4     | Lock-in: "Why? Watch the tail."        | rewind, camera flies to the tail                   |
| 4-7     | "To point up, the tail pushes down."   | down-force arrow, gamma-dot = Z_delta delta < 0    |
| 7-10    | "Nose rises. Then the wing wins."      | two force arrows and bars, path turns up           |
| 10-12.6 | "That dip is a right-half-plane zero." | h(t), zero at +2.18, "Can a controller remove it?" |
| 12.6-14 | Loop                                   | camera returns to the frame-0 view                 |

The open question is answered only in the caption/comments: a stable, causal controller cannot cancel an RHP zero.

## Model

Short-period approximation, illustrative large jet on approach (V = 70 m/s, Za = 0.6, Zd = 0.07, Ma = -0.6, Mq = -0.7, Md = -0.8),
elevator step -10 deg. Dip -0.17 m at 0.97 s, back to start altitude at 1.42 s. These are not data for a specific aircraft.
Altitude change in 3D is exaggerated x40 relative to the aircraft's own scale (A320-sized, 12 units = 37.6 m; stated on screen).
The first set of stills said "x9", which was wrong (that was scene units per metre). Pitch and elevator angles are true.
Run `node verify.mjs`, then `node stills.mjs` (writes `out/still_*.jpg`; copies sent for review live in `stills/`).
`node stills.mjs preview` writes `out/preview.mp4`: the whole 14 s as a silent 540x960 draft (not the final render, not yet a
HyperFrames composition, so `hyperframes lint` / `check` have not been run on it).

In the animation the path starts to curve up at 0.53 s (Z_alpha*alpha = -Z_delta*delta), reaches the bottom of the dip at
0.97 s and is back at the start altitude at 1.42 s. The video plays these in slow motion with one rewind at 3.0-3.8 s.

## Look

`aircraft.js` lofted fuselage with painted livery, NACA-section wings and tail, winglets, two turbofans.
`environment.js` dusk sky, procedural cloud deck, image-based lighting. Everything is deterministic (no textures from the network).
