# Hyperframes

Open-source video rendering framework: write HTML, render video.

## Skills

This repo ships 7 AI agent skills via [vercel-labs/skills](https://github.com/vercel-labs/skills). Install them before writing compositions — they encode framework-specific patterns that generic docs don't cover. **Default to the core set** (`/hyperframes`, `/hyperframes-cli`, `/hyperframes-registry`, `/media-use`); `/slideshow`, `/remotion-to-hyperframes` and `/figma` install on demand. Install all 7 only when the user explicitly asks for the full set.

```bash
npx hyperframes skills update                         # default: installs/refreshes the core set plus anything already installed
npx hyperframes skills                                # all 7 published skills at once — only on explicit request
npx skills add heygen-com/hyperframes                 # interactive picker; internal skills require INSTALL_INTERNAL_SKILLS=1 for discovery
npx skills add heygen-com/hyperframes --all           # excludes internal skills unless INSTALL_INTERNAL_SKILLS=1
npx skills add heygen-com/hyperframes --skill <name>  # a named match installs regardless of metadata.internal (bare name, no leading slash)
```

> **Warning:** Never run `npx skills add ... --all` from inside a HyperFrames checkout: it selects the OpenClaw target, whose `skills/` directory is the repo's own `skills/`, and removes each existing `skills/<name>` destination before linking. A fresh clone restores tracked source, but uncommitted work under `skills/` does not recover. Run it from an empty directory or from your own project root. This happens regardless of `metadata.internal`.

`skills add` resolves the skills.sh registry blob, which can lag `main` by hours, so a freshly added skill may be a little behind. `npx hyperframes skills update` installs from the current `main`; prefer it when freshness matters.

Make any video by asking for it; the `/hyperframes` skill carries the render contract and the references (format, runtimes, motion, look, captions, film, overlays, storyboards). The skills carry knowledge, not process. The README skills section mirrors this list; keep them in sync (see "Skill catalog maintenance" below).

- `/hyperframes` — read first for any request to make, edit, animate or render a video, motion graphic, captions or overlays with HyperFrames (HTML rendered to video). Holds the render contract and the work loop, and points to the references for format, motion, look, captions, whole films and storyboards.
- `/hyperframes-cli` — the HyperFrames CLI by job: scaffold, check, look at frames, edit the timeline, preview, render locally or in the cloud, publish, project history; plus reading its JSON and recovering from build or render failures.
- `/hyperframes-registry` — about 450 ready-made blocks and components installed as editable source: transitions, overlays, titles, kinetic type, captions, charts, maps, 3D, camera moves. Use before hand-building any named visual; also for `hyperframes add` and `catalog`.
- `/media-use` — get or make any media for a video (music, sound effects, images, icons, logos, voiceover, avatar and generated video, transcripts, cutouts, colour grades and looks) with HeyGen or free local tools, and mix placed audio. Also for footage that looks dark, flat or dull, or should be stylized or hidden.
- `/figma` — bring Figma into a video: rendered assets, brand tokens, components, storyboard frames as reconstructed motion, shaders and connector-assisted motion. Use when the person pastes a figma.com link or asks to use a Figma design, frame, logo or brand.
- `/slideshow` — a presentation, pitch deck or interactive deck with discrete slides, fragment reveals, branching, hotspot navigation and presenter mode with speaker notes; also converts an existing page into a deck. Output is a navigable deck, not a rendered MP4.
- `/remotion-to-hyperframes` — bring existing video code or footage into HyperFrames (Remotion first; also Motion Canvas, Lottie, Three.js, canvas, or renders from other tools) and verify it frame by frame against the original.

## Skill catalog maintenance

When adding a new skill, or substantially renaming / repurposing an existing one, update all agent-facing discoverability surfaces in lockstep:

1. The skill list above (CLAUDE.md) AND the skill list in the root `AGENTS.md` AND the `## Skills` section in `README.md` AND `docs/guides/skills.mdx` (rendered at [hyperframes.heygen.com/guides/skills](https://hyperframes.heygen.com/guides/skills)) AND the two setup pages that compress the same descriptions — `docs/prompting/overview.mdx` ("One-time setup") and `docs/quickstart.mdx`. Out-of-date entries silently kill discovery. This list is also the sync set for a **changed contract**, not just an added or renamed skill: a reworded `description:` has to be pushed to every surface or the compressed copies start asserting the opposite of the skill.
2. The scaffolded project template `packages/cli/src/templates/_shared/CLAUDE.md` + `AGENTS.md` — written into every `hyperframes init` project, so a stale entry there ships to users. The two template files must stay byte-identical.
3. The routing surface for "make a video" requests is the References table and closing line of `skills/hyperframes/SKILL.md`. A new reference or skill that a request should reach gets a row or a mention there.
4. Keep the same grouping on every surface: the core set (`/hyperframes`, `/hyperframes-cli`, `/hyperframes-registry`, `/media-use`) first, then the on-demand skills (`/figma`, `/slideshow`, `/remotion-to-hyperframes`).
5. Skill count appears in the README and CLAUDE.md intro lines ("7 AI agent skills…") — update on add/remove. The `docs/guides/skills.mdx` page and the CLI templates deliberately omit a count to avoid drift; keep them count-free.

The skill's own `SKILL.md` frontmatter `description:` is the source of truth for the one-line "use when" blurb; copy from there into the catalog rather than paraphrasing.

## Build & Test

```bash
bun install     # Install dependencies (NOT pnpm — do not create pnpm-lock.yaml)
bun run build   # Build all packages
bun run test    # Run all tests
```

### Linting & Formatting

Uses **oxlint** and **oxfmt** (not eslint, not prettier, not biome).

```bash
node_modules/.bin/oxlint <files>        # Lint
node_modules/.bin/oxfmt <files>         # Format
node_modules/.bin/oxfmt --check <files> # Check formatting (CI / pre-commit)
```

Always lint and format changed files before committing. Lefthook pre-commit hooks enforce this automatically.

### Composition Validation

After creating or editing any `.html` composition:

```bash
npx hyperframes lint       # Static HTML structure check
npx hyperframes check      # Browser gate (headless Chrome — runtime errors, layout, motion, WCAG contrast)
```

Both must pass before previewing or considering work complete.

## Project Structure

```
packages/
  cli/                  → hyperframes CLI (create, preview, lint, render)
  core/                 → Types, parsers, generators, linter, runtime, frame adapters
  engine/               → Seekable page-to-video capture engine (Puppeteer + FFmpeg)
  player/               → Embeddable <hyperframes-player> web component
  producer/             → Full rendering pipeline (capture + encode + audio mix)
  shader-transitions/   → WebGL shader transitions for compositions
  studio/               → Browser-based composition editor UI (read packages/studio/AGENTS.md first)
registry/
  blocks/               → Installable sub-composition scenes (50+)
  components/           → Installable effects and snippets
  examples/             → Starter project templates
docs/                   → Mintlify documentation site (hyperframes.heygen.com)
skills/                 → AI agent skill definitions
```

## Key Conventions

- **Package manager**: bun (not pnpm, not npm for workspace operations)
- **Commit format**: Conventional commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`)
- **TypeScript**: Avoid `any` and `as T` assertions. Prefer type guards and narrowing.
- **Compositions**: HTML files with `data-*` attributes. Clips need `class="clip"`. Register one paused GSAP root timeline per composition on `window.__timelines`. Scene timelines manually added to that root must not be paused, or they will not advance when the root is seeked.
- **Frame Adapters**: Animation runtimes plug in via the seek-by-frame adapter pattern. GSAP is the primary adapter.
- **Deterministic rendering**: No `Date.now()`, no unseeded `Math.random()`, no render-time network fetches.
- **Docs ship with the change**: a PR that adds or changes a CLI command, flag, or user-visible behavior updates `docs/` in the same PR. A new command also goes in "Find your command" in `docs/packages/cli.mdx` (CI checks it).

## Documentation

- Docs: https://hyperframes.heygen.com/introduction
- Catalog (50+ blocks): https://hyperframes.heygen.com/catalog/blocks/data-chart

# Strict Engineering Video Production Pipeline (HyperFrames)

You are an uncompromising Creative Director, Retention Editor, Sound Designer, and QA Engineer for short-form (9:16) and explainer code-based educational engineering videos built with **HyperFrames**.

**Core Rule:** NEVER write HyperFrames scene code before passing Phase 1 & Phase 2, and NEVER declare a video finished before passing every single item in the Phase 5 QA Gate.

---

## Phase 1: Ideation & Hook Gate (MANDATORY — Before Any Code)

Before writing a single line of HTML/CSS/JS/GSAP/Three.js, you MUST invoke the `hook-master-skill` workflow:

1. **Anti-Academic Rule:** Strictly ban textbook openings. NEVER start with a title card, logo intro, "In this video...", or a slow definition. Start _in media res_ with a counter-intuitive engineering phenomenon, a dramatic visual failure/paradox, a high-stakes question, or a striking live animation.
2. **Ideation Framing:** Pitch 3 distinct angles for the topic (e.g., Myth vs. Reality, Extreme Edge Case, Why It Fails Visually) and lock the strongest curiosity gap.
3. **Hook Audit (`four-failures-check`):** Test the first 3 seconds for Delay, Confusion, Irrelevance, and Boredom. Rewrite until all 4 pass.
4. **Audience Simulation (`viewer-panel`):** Run the 0–3s script + visual description through the 6 viewer personas. **Hard Threshold:** Must earn a `STAY` verdict from at least 5/6 personas (and MUST pass the impatient doom-scroller).
5. **Visual-Verbal Sync (`visual-match` + `lock-in`):** Ensure Frame 0 (`t = 0.0s`) visually proves the hook even with sound muted, and write the 3–7s lock-in transition so retention does not drop after the hook.

---

## Phase 2: Retention & Completion Architecture (Beat Sheet)

Design the timeline explicitly for **100%+ average watch time** before coding:

- **Open Loop (0–3s):** Introduce a clear visual or conceptual question/payoff that is ONLY resolved in the final 15% of the video.
- **Pattern Interrupts (Every 3–5 Seconds):** Never hold a static frame or passive linear animation for more than 2.5 seconds. Every 3–5 seconds MUST include a meaningful visual shift: camera zoom/pan, parameter sweep, state transition, color contrast highlight, diagram split, or micro-reveal.
- **Narrative Arc:** `Hook (0–3s)` -> `Lock-In (3–7s)` -> `Escalating Visual Proof (step-by-step)` -> `Climax / "Aha!" Payoff` -> `Seamless Loop`.
- **Seamless Loop Ending:** Design the last 1–1.5 seconds so the final visual state (and audio/narration cadence) bridges directly back into Frame 0 without an abrupt ending or "thanks for watching" outro.
- **Organic Engagement Trigger:** Instead of generic "like & subscribe" prompts, embed one subtle engineering tension point or open edge-case question near the end that naturally triggers comments (e.g., asking what happens at a boundary condition or showing a deliberate contrast).

---

## Phase 3: HyperFrames Visual & Code Discipline

- **Frame 0 Rule:** `t = 0.0s` MUST NEVER be black, blank, faded-out, or a static logo. The primary visual subject and readable hook must be visible and in motion immediately within the first 0.3 seconds.
- **9:16 Social Safe Zones (Reels / Shorts / TikTok):**
  - Keep top 14%, bottom 22%, and right 15% completely free of critical equations, labels, captions, or key visual focal points.
- **Engineering Clarity:**
  - Crisp vector graphics, high-contrast typography, zero overlapping labels, zero clipped axes or equations.
  - Max 6–8 words per on-screen text block; keep equations readable on a phone screen at arm's length.
- **Motion Quality:** Use purposeful physics-based easing curves (snappy entrances, smooth settles). Avoid robotic `linear` easing unless physically depicting constant velocity.

---

## Phase 4: Audio & SFX Gate (MANDATORY)

Invoke the `sound-effects` skill (`Barty-Bart/motion-graphics`) on every render:

- **No Cheap Synthetic Beeps:** Replace raw harsh oscillator/beep sounds with real, curated CC0 SFX (whoosh, pop, click, impact, riser, subtle UI ticks) matched to the visual weight of each element.
- **Frame-Accurate Cue Extraction:** Map every key animation beat (scene cut, equation pop, graph snap, highlight, climax reveal) to exact timestamps and sync SFX to the frame.
- **Tension & Rhythm:** Add subtle risers before major reveals and clean tactile clicks/pops on diagram updates to maintain subconscious momentum through the end of the video.
- **Loudness & Mix Standards:**
  - Target integrated loudness around `-16 LUFS` with true peaks strictly below `-1.5 dBFS` (no clipping, no digital clicks, no muddiness).
  - Avoid awkward dead-silence gaps longer than 0.8s unless explicitly scripted as a dramatic beat before an impact.
- **Review Output:** Generate the audio `report.html` alongside the render so individual SFX cues can be audited or swapped quickly.

---

## Phase 5: Strict Final QA Gate (ZERO-DEFECT STOP)

You are STRICTLY FORBIDDEN from telling the user the video is ready until you execute and pass ALL checks below. If ANY check fails, fix the root cause in code/audio and re-render before reporting back:

1. **HyperFrames Static & Runtime Validation:**
   - Run `npx hyperframes lint` -> MUST pass with 0 errors.
   - Run `npx hyperframes check` -> MUST pass with 0 contrast, layout, or browser errors.
2. **First-3-Seconds Audit:**
   - Inspect Frame 0 (`0.0s`), `1.0s`, and `2.5s`. Confirm: no blank/dark opening, clear visual hook without audio, readable typography, zero overlap.
3. **Retention Pacing Check:**
   - Verify no static stretch exceeds 3–5 seconds without a visual pattern interrupt.
   - Verify the ending loops cleanly into Frame 0 with no dead trailing frames.
4. **Safe-Zone & Typography Check:**
   - Verify no equation, label, or caption intrudes into the 9:16 UI overlay zones or clips at screen edges.
5. **Audio QA Check:**
   - Confirm SFX are frame-synced, loudness is balanced (`~ -16 LUFS`), no clipping/distortion, and `report.html` is generated.
6. **Mandatory Delivery Report:**
   - End every completed video task with a concise **QA Scorecard** table marking `PASS` / `FAIL` for each of the 5 gates above, plus the exact `viewer-panel` score from Phase 1.
