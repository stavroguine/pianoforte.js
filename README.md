# Pianoforte — atelier de mécanique

An interactive teaching application that reproduces real piano actions in 3D,
driven by a physical simulation. Every important part can be clicked to learn what
it does and to regulate it the way a piano technician does. French and English.

- **Grand action**, modelled after a Steinway Model B. Its dynamics were measured on a
  Boston GP grand action, a Steinway design (Hirschkorn 2004).
- **Upright action**, modelled after a Yamaha U1. Its dynamics were measured on a
  prototype vertical action (Masoudi 2012).
- 13 playable notes (C4–C5), sustain and soft pedals, synthesized sound, MIDI keyboard,
  slow motion down to 1/100, slow replay of the last stroke, guided lessons.

Nothing is scripted: the action is a planar multibody simulation with measured felt
contact laws, springs, friction and a waveguide string. That is why a badly regulated
action blocks, strikes twice or misses notes on its own. Every number in the specs
carries its source: see [docs/sources.md](docs/sources.md) and the
[data sheets](docs/data-sheets/).

**Try it online: <https://stavroguine.github.io/pianoforte.js/>** (a desktop browser; click
"Enable sound" to hear it).

## Using it

| | |
|---|---|
| Play | Click a key on the small keyboard, or a key top in the 3D view. **Shift + drag down** presses it slowly. |
| Dynamics | The *Dynamics* slider sets the key speed. A MIDI keyboard gives true velocity and pedals. |
| Learn | Click a part (in the 3D view or the list) to read its role and adjust it. |
| Regulate | Move the slider of a regulation point. The action is re-measured inside the simulation, and the gauge shows the result against the target range. |
| Watch | *Speed* slows the simulation down; *Slow replay* replays the last stroke at 1/25 speed and draws its curve (Technician level). |
| Whole piano | *Whole piano* shows the opened instrument (case, lid, plate, all 88 strings and keys, the action rows of every note); the simulated octave sits in place. Close views show only the octave, for clear sections. *Enlarge view* folds the side panel away. |
| Lessons | *Lessons* tab: 8 guided lessons, including the full regulation sequence of each action. |

The *Technician* level shows every part, every adjustment, the measurement table
(including touch weight) and the stroke chart.

## Development

```bash
npm install
npm run dev          # http://localhost:5173 (localhost counts as a secure context: sound and MIDI work)
npm test             # unit + integration tests (physics, faults, content)
npm run e2e          # Playwright end-to-end tests (builds, then serves on :4173)
npm run calibrate -- grand --weights    # re-regulate a simulated action (prints factory values)
npm run build        # type-check + production build into dist/
npx vite preview     # serve dist/ on :4173 — lighter than the dev server for everyday use
URL=http://localhost:4173/ GPU=1 npx tsx scripts/perf.ts   # CPU, memory and draw calls, idle and while playing (SPLIT=1: per thread)
npx tsx scripts/physics-bench.ts                            # physics cost per step of one key, and a fingerprint of its results
```

Code map:

| Folder | Content |
|---|---|
| `src/spec/` | Types of the single action description (physics + visuals) |
| `src/actions/` | Grand and upright specs (bodies, contacts, springs, regulation, visuals, strings) |
| `src/physics/` | Contact geometry, felt laws, multibody dynamics, key simulation, measurements, worker |
| `src/render/` | Three.js scene (WebGL2, drawn on demand), action view, parts drawn in batches, materials |
| `src/drawing/` | Side elevations of the parts for the part cards (rendered as SVG by `src/ui/partDrawing.ts`) |
| `src/audio/` | Modal string synthesizer (AudioWorklet) and audio engine |
| `src/ui/`, `src/app/` | Interface components, store, controller |
| `src/content/`, `src/lessons/` | Part catalogue, regulation texts, lessons (FR/EN) |

## Deployment on GitHub Pages

Each push to `main` runs [.github/workflows/pages.yml](.github/workflows/pages.yml): unit
tests, build, then publication at <https://stavroguine.github.io/pianoforte.js/>. In a fork,
enable it once in Settings → Pages → Build and deployment → Source: "GitHub Actions". Pages
serves over HTTPS with a real certificate, so sound and MIDI work without the certificate
step below.

## Deployment on a server (Docker Compose)

```bash
# on the server, in a copy of this repository
cp .env.example .env    # then set SITE_ADDRESS to the server's address(es)
docker compose up -d --build
```

The site is then served at the addresses in `SITE_ADDRESS`, for example
`https://192.0.2.10` and `https://myserver` if that name resolves on your network
(`https://localhost` when it is not set). If ports 80/443 are already used by another
reverse proxy, set `HTTP_PORT` and `HTTPS_PORT` too:

```bash
HTTP_PORT=8080 HTTPS_PORT=8443 docker compose up -d --build   # → https://192.0.2.10:8443
```

With non-standard ports, open the `https://…:8443` address directly: the automatic
HTTP→HTTPS redirect points to the default port 443.

### Why HTTPS, and the one-time certificate step

The sound engine (AudioWorklet) and the MIDI keyboard only work on secure
pages. Caddy creates its own certificate authority inside the container. Because it
runs in a container, it cannot install that authority on your computers. Do this
**once per client computer** (the root certificate is valid for 10 years):

```bash
# on the server: copy Caddy's root certificate out of the container
docker compose cp pianoforte:/data/caddy/pki/authorities/local/root.crt ./pianoforte-root.crt
```

Then install `pianoforte-root.crt` as a trusted root on each client:

- **Linux (Chrome/Chromium)**: Settings → Privacy and security → Security → Manage
  certificates → Authorities → Import, and tick "Trust this certificate for identifying websites".
- **Firefox**: Settings → Privacy & Security → Certificates → View Certificates →
  Authorities → Import.
- **macOS**: double-click it, then set it to "Always Trust" in Keychain Access.
- **Windows**: double-click → Install Certificate → Local Machine → "Trusted Root
  Certification Authorities".

Without this step the page still loads after a browser warning, but sound and MIDI stay
disabled until the certificate is trusted.

## Limits (honest list)

- No published study measured a Steinway B or a Yamaha U1 action. The closest measured
  actions are used, regulated to Steinway's published values (see the data sheets).
- Rigid bodies: Hirschkorn reports excellent agreement for forte blows and less for
  piano blows. Flexible shanks and keys are on the roadmap.
- The upright touch is heavier than a typical U1, because of the prototype's measured
  damper spring.
- The grand damper is simplified to a vertically guided part; there is no separate underlever.
- French trade vocabulary follows the UCLouvain theses (Leroy 2019, Levander 2019) and
  Williams (2003); there are regional variants.

## Licence

This work is free. You can redistribute it and/or modify it under the terms of the
Do What The Fuck You Want To Public License, Version 2, as published by Sam Hocevar.
See the [LICENSE](LICENSE) file for more details.

It comes without any warranty, to the extent permitted by applicable law.

Dependencies keep their own licences: three.js (MIT), Fraunces and IBM Plex Mono (SIL Open
Font License 1.1). The physical data come from the publications listed in
[docs/sources.md](docs/sources.md), which are credited there.

Steinway & Sons, Boston and Yamaha are trademarks of their owners. This project is not
affiliated with or endorsed by them; their names only say which instruments the actions are
modelled after.
