# Pianoforte JS: project plan (v2)

> **Status (2026-12-14): v1 built — Phases 0–8 done.** What was delivered, the regulated values, the
> verification and the deviations from this plan are in [PROGRESS.md](PROGRESS.md).

A teaching application, in Three.js, that reproduces real piano actions in 3D,
drives them with a real physics simulation, and lets the learner click every
important part to learn what it does and adjust it the way a piano technician does.

---

## 1. Decisions taken

| Topic | Decision |
|---|---|
| Actions in v1 | **Modern grand** (double escapement / repetition) and **modern upright** (tape-check) |
| Reference instruments | Grand modelled on a **Steinway Model B** (211 cm); upright on a **Yamaha U1** (121 cm) |
| Roadmap actions | Viennese *Prellmechanik* (Stein/Walter), Cristofori, English single escapement |
| Motion | **Physics simulation**: planar rigid-body dynamics, so faults *emerge* (blocking, double strike, dead note) |
| Audience | **Mixed, two levels**: *Discovery* and *Technician* |
| Geometry source | **Rebuilt from published data**: manuals, maker specs and literature, each with its source |
| Keys | **C4–C5**: one octave, 13 simulated notes, black keys included |
| Pedals in v1 | **Sustain** and **soft** pedal (una corda on the grand, half-blow rail on the upright) |
| Sound | **Synthesized**, driven by simulated hammer speed and felt hardness (voicing) |
| Input | Mouse, MIDI keyboard (Web MIDI), technician test-stroke programs |
| Languages | **French + English** from day one |
| Stack | **TypeScript + Three.js + Vite**, physics in a Web Worker |
| Devices | **Desktop browser** (tablet, projector and PWA go on the roadmap) |
| Learning modes | **Free exploration** + **Guided lessons** (fault diagnosis and side-by-side comparison go on the roadmap) |
| Hosting | a **home server** on the local network, Docker Compose, served over **HTTPS** by Caddy |
| Expert review | None available: every value and French term is cross-checked against published sources |
| Version control | Git, initialised when implementation starts |

---

## 2. Core idea: one specification, three consumers

Each action is described **once**, as a typed data specification (`spec.ts`, in mm,
g and N):

- **Parts**: a 2D profile, thickness, material, pivot, and mass and inertia
  (measured, or derived from the profile and the wood density).
- **Joints**: centre pins (fixed rail, or pinned on a parent part).
- **Springs**: rate, preload, attachment points.
- **Contact pads**: felt, cloth, buckskin, leather, each with its own material law.
- **Regulation points**: capstan, let-off button, drop screw, backcheck wire,
  key leads, spring adjustment… Each has its range, its factory value, and the
  way it changes the geometry.
- **Provenance**: every number carries its source and a confidence level.

This one spec feeds:
1. the **physics model** (bodies, joints, contacts),
2. the **3D meshes** (profiles extruded and detailed),
3. the **teaching layer** (part IDs → texts, lessons, regulation panels).

The result: *what you see is exactly what is simulated.*

### Why planar physics is accurate here
Every moving part of a piano action rotates about a centre pin perpendicular to
the key, so the whole mechanism moves in the vertical plane of its key. A 2D
multibody simulation is therefore exact for this mechanism (it ignores only tiny
lateral play), and it is how the research literature models piano actions. The 3D
render extrudes and details that plane; each note is offset along the keyboard.

The one sideways movement, the una corda shift of the grand, happens along the
keyboard and outside that plane. It is handled as an offset in the rendering and
in the sound model (which strings the hammer hits, and with which part of its felt).

---

## 3. Physics engine (custom, in a Web Worker)

General game engines (Rapier, cannon…) treat contacts as rigid and resolve them
iteratively. That cannot reproduce felt compression, a let-off at the 0.1 mm
scale, or the escapement timing at gram scale. We write a small dedicated solver.

### 3.1 Model
- **Reduced coordinates**: one rotation angle per body.
  - *Grand* (6 degrees of freedom per key): key (balance pin), wippen, repetition
    lever (pinned on the wippen), jack (pinned on the wippen), hammer (shank
    flange), damper underlever (with damper wire and head). The backcheck is rigid
    on the key. Fixed: let-off button, drop screw, hammer rest rail, damper stop
    rail, front rail, string.
  - *Upright* (5 degrees of freedom + 1 cable): key, wippen (with spoon, bridle
    wire and backcheck), jack, hammer butt/shank/head, damper lever. The **bridle
    tape** is a tension-only cable. The hammer rail is movable (soft pedal).
    Fixed: let-off rail button, string.
  - The key may **lift off the balance rail** (modelled as a contact, not a
    perfect pin), as in Masoudi et al.
- **Forces**: gravity; springs with preload (repetition spring, jack spring,
  hammer-butt and damper springs); key leads as point masses.
- **Felt and cloth contacts**: nonlinear compliant contact with hysteresis
  (Hunt–Crossley type; Stulov's model for hammer felt).
- **Friction**: regularized Coulomb friction at contacts, plus a friction torque
  at each centre pin (the "2–5 g" a technician measures).
- **Contact geometry**: rounded primitives (circle, capsule, rounded polygon)
  attached to bodies, tested only between **pre-declared pairs**: capstan↔wippen
  heel, jack↔knuckle, repetition lever↔knuckle, jack tender↔let-off button,
  hammer↔string, hammer tail↔backcheck, and so on. This keeps it cheap and
  deterministic.
- **String at the strike point**: a stiff spring-mass. That is enough for
  realistic contact time and hammer rebound, which the backcheck then catches.
  The full string vibration lives in the audio engine.

### 3.2 Integration and time
- An explicit integrator with **adaptive step size**: tiny steps (≈10 µs) while
  stiff contacts are active, larger steps otherwise. Keys at rest go to sleep.
- The simulation runs in a **Web Worker**. Snapshots go to the main thread as
  transferable buffers. No SharedArrayBuffer, so the server needs no special
  headers.
- **Time controls**: real time, slow motion down to 1/100, pause and step, and
  an **instant replay** of the last few seconds (ring buffer).

### 3.3 Finger model
The key is pushed by a "finger" (a spring-damper) that follows a force or speed
profile. Every input becomes such a profile: mouse gesture speed, MIDI velocity,
or a test program.

### 3.4 Data sources and validation targets
- **Grand (dynamics)**: Hirschkorn, McPhee & Birkett, *Dynamic modelling and
  experimental testing of a piano action mechanism* (J. Comput. Nonlinear
  Dynamics 1, 2006), and Hirschkorn's 2004 Waterloo master's thesis.
  - Their rigid-body model has the 5 main parts and 13 contact points, close to
    our grand model.
  - It was measured on a rig built around the keyboard of a **Boston grand**, a
    Steinway design, with Steinway taking part in the project. That makes it the
    closest measured data to the Steinway B, so we use it to calibrate the
    dynamics.
  - Known limit: the model matched forte blows very well and soft blows less
    well. The authors point to the flexible key and hammer (see roadmap).
- **Grand (timing)**: Askenfelt & Jansson, *From touch to string vibrations I*
  (JASA 1990).
- **Upright (dynamics)**:
  - Masoudi, Birkett & McPhee, *A mechanistic multibody model for simulating
    the dynamics of a vertical piano action* (J. Comput. Nonlinear Dynamics,
    2014): felt contact model, bridle strap, butt spring, key lifting off the
    balance rail.
  - Masoudi & Birkett's experimental validation (2015). Measured on a
    prototype vertical action.
  - Complementary upright model by Timmermans, Ceulemans & Fisette (UCLouvain).
- **Regulation values and geometry**: Steinway and Yamaha regulation
  specifications and service material, located in Phase 0, cross-checked
  against technician literature (for example Reblitz, *Piano Servicing, Tuning
  and Rebuilding*).
- **Hammer felt**: Stulov (JASA 1995). **Struck string**: Chaigne & Askenfelt
  (JASA 1994).

---

## 4. Regulation: "playing piano maker"

Each regulation point shows its **real control**: turn the capstan by quarter
turns, turn the let-off button, the drop screw, the repetition spring screw; bend
the backcheck wire; move a key lead. The screw turns in 3D, the value is shown
(mm, g, turns), and the typical target range is marked.

Typical orders of magnitude. All of them get replaced in Phase 0 by the
Steinway B and Yamaha U1 values.

| Grand | Typical | Upright | Typical |
|---|---|---|---|
| Key dip | ≈ 10 mm | Key dip | ≈ 10 mm |
| Hammer blow distance | ≈ 45–48 mm | Hammer blow distance | ≈ 45 mm |
| Let-off | ≈ 1.5–3 mm | Let-off | ≈ 3 mm |
| Drop | ≈ 1–1.5 mm below let-off | Lost motion (capstan) | none / minimal |
| Backcheck distance | ≈ 14–16 mm | Backcheck / catch distance | ≈ 15 mm |
| Repetition spring | hammer rises slowly when held | Bridle tape | adjusted to the catch |
| Down / up weight | ≈ 50 g / ≈ 20–25 g | Damper spoon timing | dampers lift at about half dip |
| Centre-pin friction | ≈ 2–5 g | Hammer / damper springs | per spec |
| Damper lift timing | at about half dip | | |

**Faults that must appear on their own in the physics (they double as acceptance tests):**
- Let-off too close → the hammer **blocks** against the string (no sound, or a choked sound).
- Let-off too far → the hammer **misses** the string at pianissimo.
- Capstan too high → the jack cannot return under the knuckle → **no repetition**, the hammer does not rest.
- Capstan too low → **lost motion**: a dead zone at the start of the key travel.
- Backcheck too far → the hammer **bounces and double-strikes**.
- Repetition spring too weak → slow repetition; too strong → the hammer **flutters** or rises on its own.
- Too much drop → sluggish repetition.
- Upright soft pedal pressed → the hammers move closer, **lost motion** appears and the touch feels shallower.

Buttons: "Factory regulation", "Worn action", "Reset this point".

---

## 5. Rendering and visualization

- **Renderer**: Three.js `WebGPURenderer`, which falls back to WebGL2 on its own.
- **Geometry**: a small 2D profile language (lines, arcs, fillets, in mm).
  Profiles are extruded to the part thickness, then detailed: centre pins and
  flanges, screws with real threads (they turn), felt, cloth and buckskin as
  separate layers, springs as wire tubes that deform with the simulation,
  damper wires, strings.
- **Materials (PBR)**: hornbeam/maple, wool felt, buckskin, cloth, brass, steel,
  lead, key covering. Procedural or CC0 textures.
- **Selection**: hover and selection outlines with the TSL `outline` node;
  labels with `CSS2DRenderer`.
- **Camera presets**: side section (default, near-orthographic), 3/4 view, and a
  close-up for each regulation point, with smooth transitions.
- **View modes**: x-ray / transparency per part, cutaway of the key frame,
  exploded view, a labels layer.
- **Live measurements**: dimension lines computed from the simulation state
  (hammer to string, let-off gap, drop, backcheck distance, key dip).
- **Charts** (Technician level): touch curve (force vs key travel, for
  down/up weight), hammer speed over time, key and hammer positions over time.
- **Design direction**: a *technician's workshop / technical drawing* look. Warm
  paper and wood tones, dimension lines drawn like engineering drawings, a
  serif + monospace type pairing. Not a generic dashboard.
- **Brands**: the app says "modelled after a Steinway Model B / Yamaha U1", for
  teaching. No logos and no brand artwork.

---

## 6. Interaction

- **Click a part** → outline → side panel showing:
  - its FR/EN name;
  - its role (one sentence in *Discovery*, the full description in *Technician*);
  - its material;
  - its linked regulation points;
  - *where it acts* in the keystroke (a mini timeline).
- **Levels**:
  - *Discovery*: main parts, simple words, few numbers.
  - *Technician*: every part, every adjustment, the numbers and the charts.
- **Units**: mm/g by default, with an optional inch toggle (English-speaking
  technicians often work in inches).
- **Playing**:
  - Mouse: press speed sets velocity; hold to keep the key down; drag slowly
    for a slow key descent.
  - MIDI keyboard through Web MIDI. Not every browser supports it: the app
    detects support and says so.
  - Test-stroke programs: pp, ff, slow descent (to watch let-off and drop),
    repeated notes at a set tempo, trill, half-stroke repetition.
- **Keys**: 13 simulated notes (C4–C5). The selected key is in full detail;
  the others use a lighter level of detail.
- **Pedals** (on screen, or from the MIDI keyboard's pedals):
  - *Sustain*: lifts all the dampers.
  - *Soft, grand (una corda)*: shifts the keyboard and action sideways. Each
    hammer then strikes 2 of its 3 strings, with a less compacted part of its
    felt.
  - *Soft, upright*: moves the hammer rail towards the strings. The hammer
    blow gets shorter and lost motion appears, which is a good regulation lesson.

---

## 7. Sound (AudioWorklet)

- On impact, the physics sends the hammer speed and the felt parameters to the
  audio engine.
- The audio engine models the **hammer–string contact** (Stulov hysteretic felt)
  exciting a **stiff string** (modal, with inharmonicity, 3 slightly detuned
  unison strings, using the C4–C5 string data of each instrument), then a
  soundboard/body filter.
- **Dampers**: when the damper felt touches the string again, the damping rises.
  The timing comes from the simulation.
- **Una corda**: 2 strings struck instead of 3, with softer felt → quieter and
  a different timbre. The third string keeps resonating in sympathy.
- **Voicing** (felt hardness) → brighter or softer tone.
- Regulation can be heard: blocking means no note; a double strike means two
  attacks; a pianissimo miss means silence.

---

## 8. Teaching content

- **Part catalogue** in FR and EN for both actions (≈ 25–35 parts each).
- **FR↔EN glossary** of trade terms, built from published French and English
  references, each term citing its source. With no technician to review it,
  variants are listed wherever sources disagree.
- **Lesson engine**: scripted steps (camera move, highlight, slow-motion
  stroke, text, then a task such as "set the let-off to 2 mm" that is checked
  against the simulation state).
- **First lessons**:
  1. Anatomy of a keystroke (grand), in slow motion.
  2. Escapement and let-off: why the hammer must fly free.
  3. Double escapement: the repetition lever and fast repeated notes.
  4. Dampers and the sustain pedal.
  5. The upright action: bridle tape, catcher, and why it repeats more slowly.
  6. The soft pedals: una corda on the grand, half-blow on the upright.
  7. Grand regulation sequence, in the order a technician follows.
  8. Upright regulation sequence.
- **Format**: Markdown with frontmatter, one file per part or lesson per language.

---

## 9. Project structure

```
src/
  main.ts
  app/            store (state), mode/level, routing between actions and lessons
  spec/           spec types + validation, units, provenance
  actions/
    grand/        spec.ts (Steinway B: geometry, mass, springs, regulation), topology.ts
    upright/      spec.ts (Yamaha U1), topology.ts
  physics/        worker.ts, multibody.ts, contacts.ts, felt.ts, integrator.ts, finger.ts
  geometry/       profile DSL (2D), extrusion, screws, springs, felts
  render/         scene, materials, part meshes, selection/outline, cameras, overlays
  audio/          worklet (hammer–string, stiff string, dampers, una corda), voicing
  input/          pointer, midi (keys + pedals), test strokes
  ui/             panels, regulation controls, levels, timeline, charts
  lessons/        engine + lesson scripts
  i18n/
content/
  fr/  en/        parts/, lessons/, glossary
docs/
  PLAN.md  sources.md  data-sheets/ (one per action)
deploy/
  Caddyfile
tests/            unit (Vitest) + e2e (Playwright)
Dockerfile
docker-compose.yml
```

---

## 10. Phases

Each phase ends with something visible and tested.

**Phase 0: Research and data sheets** *(little code)*
- Initialise the git repository.
- Collect dimensions, masses, inertias, spring rates, felt parameters and
  factory regulation values for the **Steinway B** and **Yamaha U1** actions,
  plus the C4–C5 string data (lengths, diameters, strike points) of each.
- Write `docs/sources.md` (every value with ≥ 2 sources where possible) and a
  draft FR/EN glossary.
- Deliverable: `grand/spec.ts` v0 and a script that draws the spec as a 2D SVG,
  for comparison with the reference drawings.

**Phase 1: Skeleton, static 3D, first deployment**
- Vite + TS + Three.js, the profile language, and a static grand action for one
  key, built from the spec.
- Camera, picking, outline, part panel in FR/EN.
- Dockerfile, Compose file and Caddy, deployed to the home server over HTTPS from this
  first build, so HTTPS, sound and MIDI are tested in real conditions early.

**Phase 2: Physics core (grand, one key)**
- Solver in the worker, contacts and felts, springs, friction, finger model, mouse input.
- Slow motion and replay.
- Tests against the literature (timing, hammer speed); CPU benchmark.

**Phase 3: Regulation**
- Regulation points linked to geometry and physics; 3D controls and panels;
  live measurements.
- The *Discovery* / *Technician* levels.
- The faults of section 4 appear and are covered by tests.

**Phase 4: Sound and pedals**
- AudioWorklet synth, dampers, voicing.
- Sustain pedal and una corda.

**Phase 5: Keyboard and inputs**
- 13 keys (C4–C5, with the black keys' own geometry), Web MIDI (keys and
  pedals), test programs, charts.

**Phase 6: Upright action**
- Yamaha U1 spec, topology (bridle tape, catcher, spoon), half-blow soft
  pedal, the same tools as the grand.

**Phase 7: Guided lessons**
- Lesson engine and the first 8 lessons in FR and EN.

**Phase 8: Polish and release**
- Visual design pass, performance, accessibility (keyboard navigation of the
  parts list), user documentation, release on the home server.

---

## 11. Quality and tests

- **Vitest**:
  - Physics: energy is conserved when there is no damping; contact force
    curves; joint consistency; determinism.
  - The spec passes schema validation, and every value has a source.
  - Regulation: the let-off happens within ±0.1 mm of its setting on a slow
    descent.
  - The faults of section 4 appear.
  - The lesson engine works.
  - i18n is complete: every key exists in FR and EN.
- **Playwright**: load, click a part, change a setting, play a note.
  Screenshots at desktop widths (1024, 1440, 1920).
- **Coverage**: ≥ 80% on everything except rendering code.

---

## 12. Deployment on a home server

- **Target**: a home server on the local network, with Docker Compose.
- **Why HTTPS is required**: sound (AudioWorklet), Web MIDI and WebGPU only work
  on secure pages, meaning HTTPS or `localhost`. Over plain
  `http://<server address>` there would be no sound and no MIDI, and the renderer
  would fall back to WebGL2.
- **Files**:
  - `Dockerfile`, in two stages: Node builds the static site with Vite, then a
    Caddy image serves `dist/`.
  - `docker-compose.yml`: one `pianoforte` service, ports 80/443, and a volume
    for Caddy's data so its certificates survive restarts.
  - `deploy/Caddyfile`: site addresses from `SITE_ADDRESS` (the server's IP, and its
    name if it resolves on the network), `tls internal` (Caddy's own local certificate
    authority), compression, long cache for hashed assets.
- **One-time step on each client computer**: Caddy can't install its root
  certificate in the computers' trust stores from inside a container. We copy
  the root certificate out of the Caddy data volume and install it once on each
  computer that will open the app. The root certificate lasts 10 years by
  default.
- **Update**: `docker compose up -d --build` on the server, after the new code is there.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| Data for the exact Steinway B / Yamaha U1 actions is incomplete | Maker regulation specs for the settings; Boston-rig (grand) and prototype-action (upright) measurements for the dynamics; gaps filled by estimates flagged in the spec |
| No expert reviewer | ≥ 2 published sources per value where possible; provenance and confidence stored in the spec; physics checked against measured data |
| Stiff contacts make the CPU cost too high | Adaptive step, sleeping keys, pre-declared contact pairs; a benchmark in Phase 2; fallback to a WASM solver (Rust) |
| Felt parameters are uncertain | Calibrate on known targets: contact time ≈ 1–4 ms, hammer speed range, let-off point |
| Soft blows are less accurate with rigid bodies (as Hirschkorn reports) | Accept for v1 and document it; flexible shank and key on the roadmap |
| French trade vocabulary varies | Glossary built from published French sources; variants listed where sources disagree |
| Self-signed HTTPS on the LAN | Caddy root certificate installed once per client computer; steps written in the README |
| Scope creep | Roadmap items stay out of v1 |

---

## 14. Roadmap (after v1)

- Historical actions: Viennese *Prellmechanik*, Cristofori, English single escapement, Érard 1821.
- **Fault diagnosis** mode (a badly regulated key to find and fix).
- **Grand vs upright comparison**, side by side and synchronized.
- Tablet, projector mode, offline PWA.
- Middle pedals: the Steinway B's sostenuto and the U1's middle pedal.
- Flexible hammer shank and key, full 88-key keyboard, detailed sculpted models.

---

## 15. Open questions

1. **Ports on the server**: does it already run a reverse proxy on ports 80/443
   (Traefik, nginx, Nginx Proxy Manager…)? If it does, the app should sit behind
   it instead of running its own Caddy on 443.
2. **Getting code onto the server**: through a git remote (GitHub, Gitea…) that the
   server pulls from, or by copying over SSH (rsync) from this machine?
3. **Client computers**: which computers will open the app (each needs the
   certificate installed once), and does the server's name resolve on them, or
   only the IP?
