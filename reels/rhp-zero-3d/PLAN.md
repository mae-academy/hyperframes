# RHP zero, 3D aircraft: Phase 1 + 2 gates (stills only)

`hook-master-skill` and `sound-effects` are NOT installed (the download was blocked in this session), so the hook audit below is a
manual substitute and the 6-persona `viewer-panel` has NOT been run. No score is claimed.

## Angles

1. **Paradox (locked):** pull up, and the aircraft goes down first.
2. Edge case: a late landing flare makes you hit harder.
3. Control failure: raise the altitude-loop gain and the autopilot goes unstable.

## Hook audit, 0-3 s (manual)

| Failure     | Check                                   | Result |
| ----------- | --------------------------------------- | ------ |
| Delay       | frame 0 is mid-dip, moving              | pass   |
| Confusion   | one object, one reference line, 5 words | pass   |
| Irrelevance | every control student meets RHP zeros   | pass   |
| Boredom     | the picture contradicts the command     | pass   |

## Beat sheet (14 s, loop)

| t (s)   | Beat                                                    | Visual change                                 |
| ------- | ------------------------------------------------------- | --------------------------------------------- |
| 0-3     | Hook: "Pull up. It drops first."                        | side view, dip below the start altitude       |
| 3-7     | Lock-in: "To point up, the tail pushes down."           | camera flies to the tail, down-force arrow    |
| 7-10    | Proof: moment rotates, angle of attack grows, lift wins | arrows swap, camera pulls back, path turns up |
| 10-12.5 | Payoff: "That dip is a right-half-plane zero."          | h(t) and s-plane, zero at +2.18               |
| 12.5-14 | Loop: "Can a controller remove it?"                     | camera returns to the frame-0 view            |

The open question is answered only in the caption/comments: a stable, causal controller cannot cancel an RHP zero.

## Model

Short-period approximation, illustrative large jet on approach (V = 70 m/s, Za = 0.6, Zd = 0.07, Ma = -0.6, Mq = -0.7, Md = -0.8),
elevator step -10 deg. Dip -17 cm at 0.97 s, back to start altitude at 1.42 s. These are not data for a specific aircraft.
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

## Open conflict with the earlier brief

CLAUDE.md Phase 4 asks for whooshes, risers and clicks at -16 LUFS; the new reel plan asks for light SFX only, no sweeps.
Needs a decision before audio.
