# Progress log

## 2026-12-14 — v1 complete (Phases 0–8)

### Done
- **Phase 0 — data.** Two complete, measured multibody models: Hirschkorn 2004 (Boston GP grand action,
  Steinway design) and Masoudi 2012 (prototype vertical action). French vocabulary from Leroy 2019 and
  Levander 2019. See `docs/sources.md`, `docs/data-sheets/`, `docs/glossary.md`, `docs/drawings/*.svg`.
- **Phase 1–2 — 3D and physics.** Planar multibody solver (reduced coordinates, felt contacts with
  hysteresis, capped friction, springs, bridle strap, waveguide string) in Web Workers; Three.js
  WebGPURenderer (WebGL2 fallback); clickable parts, labels, x-ray, isolate-note, camera presets.
- **Phase 3 — regulation.** Every regulation point in `src/actions/*/regulation.ts`; factory values found by
  regulating the simulated action in technician order (`scripts/calibrate.ts`). Faults emerge on their own
  (`src/physics/faults.test.ts`).
- **Phase 4 — sound and pedals.** AudioWorklet modal synthesizer driven by simulated hammer speed and
  contact time; dampers; sustain; una corda (grand) and half-blow (upright).
- **Phase 5 — keyboard and inputs.** 13 keys C4–C5, mouse/keyboard strip, Web MIDI (notes, CC64, CC67),
  7 test strokes, slow replay with stroke chart.
- **Phase 6 — upright.** Same tools as the grand.
- **Phase 7 — lessons.** 8 guided lessons (FR/EN) with tasks checked against the simulation.
- **Phase 8 — release.** Docker image (Node build → Caddy, `tls internal`), Compose file, README with the
  certificate procedure; tested locally over HTTPS.

### Regulated factory state (simulation)
| | Grand | Upright |
|---|---|---|
| Key dip | 10.0 mm | 10.5 mm |
| Blow | 48.0 mm | 48.0 mm |
| Let-off | 1.0 mm | 2.1 mm |
| Drop | 3.0 mm | — |
| Backcheck | 15.0 mm | 15.0 mm |
| Lost motion | — | 0.5 mm |
| Dampers lift at | 50 % of dip | 50 % of dip |
| Down / up weight | 51 g / 29 g | 72 g / 30 g |
| Medium blow | 3.5 m/s, contact ≈ 2 ms | — |
| Fortissimo | 6.5 m/s, contact ≈ 2 ms | — |

### Verification
- 92 unit/integration tests (Vitest), 97.7 % line coverage of non-rendering code.
- 8 Playwright end-to-end tests (production build), screenshots at 1024/1440/1920 px.
- Docker image built and served over HTTPS locally (secure context, sound engine, strike OK).

### Deviations from the plan (and why)
- Teaching texts are typed TypeScript objects `{ fr, en }`, not Markdown files: the compiler and a test
  guarantee both languages are complete.
- UI in plain TypeScript components (no Lit): fewer dependencies.
- Selection highlighted with emissive materials instead of the TSL outline pass: identical on WebGPU and WebGL2.
- Physics split over up to 4 live workers (notes dealt round-robin): one key costs ~60–90 % of a core at
  20 µs steps; a 40 µs step was tested and rejected (fortissimo hammers passed through the string).
- Key dip is measured geometrically (dip block), let-off as the hammer's closest approach on a slow descent.
- Upright lost motion regulated to 0.5 mm (reference guide: about 1 mm): with 1 mm the prototype geometry
  leaves too little travel for a 2 mm let-off at 10.5 mm dip. The upright touch is heavier (72 g down)
  because of the prototype's measured damper spring; key leads (37 g) keep a firm return (30 g up).
- The upright backcheck felt position is our design; its check distance is steep (≈13 mm per mm of wire).

### 2026-12-14 (later) — fixes and whole-piano view
- **Bug fixed: black keys broke the action.** Black keys are played 50 mm further back; their front-rail
  felt moved but the key's underside contact segment did not, so they had no bottom stop and the finger
  drove the key round until the action came apart. The segment now moves with the felt; the finger never
  pushes beyond 16 mm (safety); never-moved keys report a correct depth. Regression tests for a black-key
  chord on both actions.
- **Whole opened piano**: `src/render/pianoShell.ts` — grand (Model B proportions: rim, propped lid,
  soundboard, plate, 88 strings with copper bass, full keyboard, legs, lyre) and upright (U1 proportions:
  case, open top, back and plate, vertical strings, kneeboard, toe blocks, pedals), with the 75 other notes'
  actions drawn at rest (instanced, low detail). Shown in the *Whole piano* view; close views keep only the
  simulated octave (and strings) so sections stay readable. *Enlarge view* folds the side panel.

### 2026-12-15 — case and handedness fixes
- **Grand front opened.** The rim was extruded from the closed case outline, which put a black wall across
  the keyboard. It is now a U-shaped band ending at the back of the cheek blocks; the lid is cut to match.
- **Instrument no longer mirrored.** Geometry is authored with x towards the player, y up, z towards the
  treble, which in a right-handed scene put the treble on the player's left. Everything authored now sits
  under `SceneRenderer.world`, a reflection z → −z (both renderers flip face winding for it). Camera targets
  are given in authored coordinates and converted; camera offsets and presets are world-space. The section
  view looks the same (now seen from the bass side); the whole-piano views look from the treble side, where
  the grand's lid opens. The drafting grid moves to whichever side faces away from the camera.
- **Part drawings.** Each part card opens with a small side elevation (SVG) of the part, picked out in the
  accent colour among its neighbours, with a millimetre grid and scale bar. It is drawn from the same 2D
  profiles and forward kinematics as the 3D view (`src/drawing/partSketch.ts`, rendered by
  `src/ui/partDrawing.ts`), at the current regulation and at the rest pose of E4 taken from the live
  simulation (`Controller.restPose()`, which now also feeds the shell's static rows). Strings are framed
  where the hammer and damper felts meet them. The drawing is made when the card opens; it does not follow
  the regulation sliders live.

### 2026-12-17 — lighter at rest (optimisation step 1)
- **Draw only when something changes.** The scene is redrawn when the camera moves (controls, damping,
  tweens) or on `SceneRenderer.invalidate()`: physics frames, any store change, resize, labels. Pixel ratio
  capped at 1.5.
- **Workers rest with the keys.** When every key is asleep and the pedals are still, a worker lets
  simulated time run without computing (`Simulation.idle()`/`skip()`), records the unchanging frame
  (`Recorder.recordFrame`), so clocks and replays stay aligned, and sends no frame until something changes.
- **Measuring worker on demand.** Started for a measurement, stopped after 20 s without one.
- **Measured** with `scripts/perf.ts` (headless Chromium on the Intel UHD GPU, production build, 1440×900):

  | | before | after |
  |---|---|---|
  | CPU at rest (% of one core) | 192 | 12–13 |
  | CPU playing one key every 0.5 s | 262 | 264 |
  | Memory at rest (PSS, all Chromium processes) | 570 MB | 513–520 MB |

  What is left at rest: the four workers' 16 ms timers (~4 %), and the browser frame loop that three.js keeps
  running (~6 %, main thread and compositor).
- **Finding for step 2.** While playing single notes, drawing costs more than the physics: main thread
  ~95 % and GPU process ~74 % against ~66 % for the workers. A profile puts three quarters of the main
  thread in three.js per-object work (about 700 objects, each drawn twice per frame: shadow pass and image)
  and per-frame matrix updates. Chords remain physics-bound (~3 cores for 13 keys).

### 2026-12-17 — lighter while playing (optimisation step 2, first part)
- **Classic `WebGLRenderer` instead of `WebGPURenderer`** (deviation from PLAN §renderer). Linux
  browsers have no WebGPU, so `WebGPURenderer` ran its WebGL2 fallback, whose per-object cost is high:
  one frame of ~900 draw calls took ~25 ms of main-thread CPU. The classic renderer is a drop-in here
  (standard materials only). Side effects: a single three.js core in the bundle (1,042 → 766 kB,
  gzip 292 → 205 kB) and the scene background now shows the exact paper colour.
- **Action motion drawn at 30 frames/s.** Physics and replay frames call `invalidateMotion()`; camera
  moves and state changes still draw at once. Store fields refreshed by every frame (`live`, `load`,
  `lastStrike`, `strikeCount`) no longer request a redraw.
- **Fewer shadow casters**: only parts at least 25 mm across, no wires or strings (`castsShadow`).
- **No per-frame matrix work** for what does not move: scene root, `world`, the action view's nodes
  (`matrixAutoUpdate` off, `updateMatrix()` where they move); notes whose state is unchanged are skipped.
- **Labels renderer skipped when there are no labels** (it walks the whole scene each call).
- **Measured** (`scripts/perf.ts`, same machine and conditions as step 1; playing = E4 every 0.5 s, the
  selected key, so the camera stays still):

  | | step 1 | now |
  |---|---|---|
  | Frames drawn per second while playing | 47.6 | 28.3 |
  | CPU playing (% of one core) | 231–237 | 154–157 |
  | main thread / GPU process | 90–93 / 76 | 44–45 / 40–43 |
  | Memory at rest (PSS) | 513–521 MB | 482–485 MB |

  Playing different keys on the on-screen keyboard also moves the camera (it follows the selected
  note), which draws at full rate: 290 → 233–245 %.
- **Still expensive: a frame costs ~16 ms of main-thread CPU** for ~900 draw calls. Next lever: draw
  each part of the 13 notes as one instanced batch (about 900 → 250 draws).

### 2026-12-17 — parts drawn in batches (optimisation step 2, second part)
- **`PartBatches` (`src/render/partBatches.ts`)**: the 13 simulated notes' parts are drawn by
  three.js `BatchedMesh`es, one per material × shadow casting × look (opaque or x-ray), each one
  draw call. The part meshes stay in the scene graph for picking, labels and the per-part logic, on a
  layer the camera does not draw (`PROXY_LAYER`, which the picker tests); whatever moves a mesh passes
  it to `sync()`, which copies its placement into its instances. A highlighted (selected or hovered)
  part is drawn by its own mesh; batches with nothing to show are hidden. Batches have their own
  material objects (`MaterialLibrary.batched`): one material drawn by both a batch and a plain mesh
  would switch shader programs at every draw. The keyboard-wide rails stay plain meshes.
- **Springs and straps** of all notes are one `LineSegments` with vertex colours (was one line per
  link and note).
- **Draw calls per frame: ~900 → 84.** Screenshots of both builds in the same states (default view,
  highlighted part, x-ray, whole piano, upright, both pedals down) differ by at most 33 pixels;
  clicking the same 8 points of the 3D view selects the same parts.
- **Measured** (`scripts/perf.ts`, which now also counts WebGL draw calls; same machine; three to four
  alternating runs each, as run-to-run noise is ~10 %):

  | | first part | now |
  |---|---|---|
  | Draw calls per frame | ~900 | 84 |
  | CPU playing (% of one core) | 126–133 | 102–112 |
  | main thread / GPU process | 34–37 / 31–35 | 22–27 / 23–27 |
  | Memory at rest (PSS) | ~486 MB | ~485 MB |

  These baseline figures are lower than the first part's table: today's runs were quieter.
- **What is left on the main thread**: a profile while playing shows it ~83 % idle; 3D drawing is now
  a small share. The largest remaining items are the live readings panel, rebuilt as DOM on every
  physics frame, and `num()`, which builds a number formatter at each call. The physics workers
  (~40 % of one core while playing) are now the largest cost.

### 2026-12-17 — lighter live readings (optimisation step 2, small fixes)
- **HUD built once, updated in place**: it was rebuilt as DOM on every display frame while anything
  moved (and its store subscription fired on every store change). Now only texts that changed are
  written, and only when the readings, the strike, the language or the selected note change.
- **`num()` keeps one `Intl.NumberFormat` per language and digit count** instead of building one at
  every call (same output; covered by a new test).
- **Sidebar refresh key**: "key pressed" is now a boolean (`keyDepth && …` gave `0` or `false` at rest,
  two different keys, so the gauges and table could be rebuilt for nothing).
- **Measured** with a main-thread CPU profile while playing E4 every 0.5 s (two runs each): main thread
  busy 15.3–15.5 % → 12.1–12.6 % of the time (script 7.7–7.9 → 6.2–6.4 %, style/layout/GPU calls
  7.3–7.5 → 5.8–6.1 %). Whole-browser CPU did not move beyond the run-to-run noise, which the
  physics worker dominates (38–46 % of one core).

### 2026-12-17 — physics (optimisation step 3, first part)
- **What one key costs.** `scripts/physics-bench.ts` plays E4 like a mouse click every 0.5 s on each
  action: 3.4–3.6 µs per 20 µs step (grand), 3.0–3.2 µs (upright), i.e. 15–18 % of one core for one
  moving key, measured continuously. It also prints a fingerprint (hash of every state and strike):
  optimisations must leave it unchanged (it differs between JavaScript engines: compare like with like).
- **Why the app shows ~40 %** for the worker of a moving key: the worker computes in bursts (~6 ms
  every 16 ms) and this laptop's power management (intel_pstate, powersave) runs such bursts at a
  lower clock. The same code paced like the worker costs 7.6–8.5 µs per step against 3.7 µs run
  continuously; neither the build (Vite or esbuild), Chrome, nor the worker's loop explains it (each
  checked). So the CPU share of the physics drops less than its work when the work is cut.
- **Bug fixed: the live simulation ran 4 % fast.** Each 250 µs chunk was rounded to 13 steps of 20 µs
  (260 µs). The worker now turns wall time into whole steps with `StepClock`, carrying the remainder,
  and advances in chunks of 13 steps (`Simulation.advanceSteps` / `skipSteps`).
- **Friction cap without a solve when it cannot bind**: w = gᵀM⁻¹g is bounded by
  (Σ|gᵢ|√(M⁻¹)ᵢᵢ)²; when the friction force is under half the cap that bound gives, the solve is
  skipped (56 % of the calls on the grand, 94 % on the upright). Same fingerprints; upright ~6 % faster.
- **Tried and dropped** (no measurable gain): computing only the lower half of the mass matrix,
  placing frame-fixed contact sides once.
- **Measured, not done**: skipping contacts that cannot touch (a bound on how fast the gap closes)
  would save at most ~20 % of the work (estimated by checking non-touching contacts every 10th step).

### 2026-12-17 — keys sleep once their parts are still (optimisation step 3, second part)
- **The string no longer keeps a key awake** unless the hammer touches it. After a click the parts
  were still at ~0.37 s (grand) / ~0.71 s (upright), but the string model at the strike point rang
  down (1.5 % loss per reflection) and crept under the damper slowly enough to stay just above the
  sleep threshold until ~1 s. It does not drive the sound (the synthesizer has its own strings);
  sleeping freezes it like the parts' leftover motion, as at start-up.
- **Awake time after one click**: grand 0.90–1.26 s → 0.43–0.49 s, upright 1.01–1.12 s → 0.77–0.83 s.
  Strikes of a grand key played every 0.5 s (it now sleeps between them) stay within 0.5 % of before
  (3.975–3.999 m/s, contact 1.92 ms); upright results are unchanged (same fingerprint).
- **Measured in the app** (`scripts/perf.ts`, which takes `PLAY_EVERY`; two runs each): one click every
  2 s, busiest worker 22.6–23.2 % → 10.5–11.7 % of a core, whole browser 57–58 % → 34–38 % (frames and
  drawing stop sooner too). One click every 0.5 s: no difference beyond noise (keys hardly sleep).

### Open items
1. Deployment on a home server is ready but not done: set SITE_ADDRESS (`.env`), confirm ports 80/443
   are free (or set HTTP_PORT/HTTPS_PORT), how the code reaches the server (git remote or rsync), and install the Caddy root certificate on the clients.
2. Roadmap (PLAN §14): historical actions, fault-diagnosis mode, grand/upright comparison, tablet/PWA,
   middle pedals, flexible shank and key, 88 keys.
