# Modified DH: two-hands method (125 s, silent + SFX)

Convention (Craig): ^{i-1}_iT = Rot_X(alpha_{i-1}) Trans*X(a*{i-1}) Rot_Z(theta_i) Trans_Z(d_i).
Everything on screen comes from `tools/kin.mjs` (the same dhT/fourbar code is injected into the scene scripts);
`node tools/verify_dh.mjs` checks 33 properties (all pass).

## Corrections to the master prompt

1. **Four-bar loop closure.** Product of the four rows alone is NOT the identity (checked numerically; the script asserts it fails).
   The chain closes only with the ground link as a 5th transform: a_4 = L_0, theta_5 = 180 deg, X_4 pointing O2 -> O1.
   The video shows row 5 and T01 T12 T23 T34 T45 = I. Only 1 DOF: theta_2, theta_3, theta_4 are functions of theta_1.
2. **Mirror-handed left hand.** A left hand's thumb x index gives a left-handed triad (Y would point the wrong way).
   Only thumb (Z) and index (X) are used, Y is never drawn, so the frames are right-handed as in DH.
3. **SCARA simplification.** d_1 = d_2 = 0 (links coplanar), d_4 is a constant tool offset; Z_3, Z_4 point down (alpha_2 = 180 deg).
4. **No narration.** No TTS key: callouts + SFX only, as in the earlier videos.
