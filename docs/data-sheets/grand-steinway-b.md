# Data sheet — grand action (modelled after Steinway Model B)

Spec: `src/actions/grand/`. Frames: origin at the key balance pin, +x towards the player, +y up (metres).

## Bodies (Hirschkorn 2004, Table A.1)

| Body | Mass (g) | I about CoM (kg·m²) | CoM (mm) | Pin (mm) | Joint friction A (N·m) |
|---|---|---|---|---|---|
| Key | 120.08 | 2.75e-3 | (51.4, 15.8) | (0, 0) | 0.0122 |
| Wippen | 11.96 | 1.69e-5 | (50.2, −1.8) | (−181.0, 52.8) | 3.97e-4 |
| Jack | 2.65 | 7.78e-7 | (0.8, 19.5) | wippen (98.9, −3.5) | 3.97e-4 |
| Repetition lever | 3.71 | 4.10e-6 | (2.1, −1.2) | wippen (48.3, 27.5) | 2.47e-3 |
| Hammer | 11.74 | 2.90e-5 | (−102.2, 14.5) | (−88.3, 116.6) | 1.01e-3 |
| Damper (design) | 16 (effective) | — (slider) | — | slider at string top | 0.02 N |

## Springs (Hirschkorn A.4)
- Jack spring: constant torque 0.0042 N·m.
- Repetition spring: T = −0.073 (θr − 0.832) N·m.

## Contacts (Hirschkorn Table A.8): f = (a x³ + b x² + c x)(1 + D ẋ)
Capstan/heel, front rail, back rail, backcheck/tail, jack stop, repetition stop, jack/knuckle, jack toe/let-off
button, jack/repetition window, repetition/knuckle, repetition/drop screw, hammer/string, shank/rest rail —
coefficients transcribed verbatim in `contacts.ts`.

## Regulation targets
| Measure | Target | Range | Source |
|---|---|---|---|
| Key dip | 10.0 mm | 9.9–10.7 | Steinway (.400", .390–.420") |
| Blow distance | 48.0 mm | 46.5–49.5 | Hirschkorn §2.3 |
| Let-off | 1.0 mm | 0.8–1.6 | Steinway (1/32"–1/16") |
| Drop (hammer–string after let-off) | 3.0 mm | 2.2–3.8 | Hirschkorn §2.3 |
| Backcheck | 15.0 mm | 12.5–17.5 | Hirschkorn §2.3 |
| Damper lift | 50 % of dip | 40–60 | regulation practice |

## Unregulated published geometry, as measured in our simulation
Blow 48.16 mm, backcheck 15.5 mm, key dip 9.6 mm (5 N), damper 55 %, downweight 50.8 g, upweight 29 g;
let-off 13.9 mm and drop 10.4 mm before regulation (as the thesis explains, the model must be regulated).
Factory values after calibration: see `regulation.ts`.

## Strings (C4 reference, Chaigne & Askenfelt 1994)
L = 0.62 m, μ = 6.34 g/m, T = 670 N, strike ratio 0.12, 3 strings per note. C♯4–C5 derived.
