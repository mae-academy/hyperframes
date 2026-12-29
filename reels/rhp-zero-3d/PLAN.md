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
Vertical motion in 3D is exaggerated x9 (stated on screen); pitch and elevator angles are true. Run `node verify.mjs`.

## Open conflict with the earlier brief

CLAUDE.md Phase 4 asks for whooshes, risers and clicks at -16 LUFS; the new reel plan asks for light SFX only, no sweeps.
Needs a decision before audio.
