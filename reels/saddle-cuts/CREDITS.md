# Sources and licences: saddle-cuts

Every sound in the reel is a recording. Nothing is synthesised. The music is an original arrangement (`sound.py`) played on the recorded
notes below; added processing is pitch shifting, envelopes, a room reverb, a gentle high-frequency lift and a peak limiter.

| Used for                                        | Recording                                                | Source                                                                                                                                                                               | Licence   | Credit needed                   |
| ----------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | ------------------------------- |
| Piano                                           | Salamander Grand Piano V3 (Yamaha C5), by Alexander Holm | npm `@audio-samples/piano-velocity5`, `-velocity8` (1.0.5)                                                                                                                           | CC BY 3.0 | **Yes** (line in `caption.txt`) |
| Cello and violin sections                       | VSCO 2 Community Edition, Versilian Studios              | npm `@minicut/music-samples-2` (1.0.0)                                                                                                                                               | CC0 1.0   | No                              |
| Timpani, bass drum                              | VSCO 2 Community Edition                                 | npm `@minicut/music-samples-2`                                                                                                                                                       | CC0 1.0   | No                              |
| Woodblock (the first stick landing)             | Versilian Community Sample Library                       | npm `@minicut/music-samples-1` (1.0.0)                                                                                                                                               | CC0 1.0   | No                              |
| Knife chop (each cut)                           | "slice.wav" by 14FPanskaKremenakova_Marie                | [Freesound 418527](https://freesound.org/s/418527/)                                                                                                                                  | CC0 1.0   | No                              |
| Singing bowl (the middle cut, the bare lattice) | "singing bowl - single strike 4" by s-light              | [Freesound 415137](https://freesound.org/s/415137/)                                                                                                                                  | CC0 1.0   | No                              |
| Wine glass notes (a curve landing on the card)  | "Wine Glass Hit D6 / A5 / F#5 / F#4" by spectral9        | Freesound [255648](https://freesound.org/s/255648/), [255651](https://freesound.org/s/255651/), [255652](https://freesound.org/s/255652/), [255624](https://freesound.org/s/255624/) | CC0 1.0   | No                              |

The Freesound clips were downloaded from the FSD50K mirror on Hugging Face (`Fhrozen/FSD50k`), whose metadata carries each clip's licence
and uploader. The CC BY 3.0 licence of the Salamander piano is the one stated by its author for the V3 release; the npm package's own MIT
licence covers its packaging code, not the recordings.

## Picture

| Item                                             | Source                  | Licence                              |
| ------------------------------------------------ | ----------------------- | ------------------------------------ |
| three.js                                         | npm `three@0.185.1`     | MIT                                  |
| Inter (headlines)                                | npm `@fontsource/inter` | SIL OFL 1.1 (`assets/inter/LICENSE`) |
| KaTeX fonts (equations), GSAP (background drift) | `reels/_liquid/`        | KaTeX MIT; GSAP standard licence     |
