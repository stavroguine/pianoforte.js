# Data sheet — upright action (modelled after Yamaha U1)

Spec: `src/actions/upright/`. Frames: origin at the key balance pin, +x towards the player, +y up (metres).

## Bodies (Masoudi 2012, Tables A.1, A.2, A.14)

| Body | Mass (g) | I about CoM (kg·m²) | CoM (mm) | Pin (mm) | Joint friction A (N·m) |
|---|---|---|---|---|---|
| Key | 117.6 | 1.741e-3 | (−46.3, 13.1) | (0, 0) | 0.0079 |
| Wippen + backcheck + wire | 14.73 | 3.705e-5 | (41.0, 25.6) | (−178, 48.9) | 7.94e-4 |
| Jack | 2.88 | 1.892e-6 | (1.2, 25.6) | wippen (33.8, 14.5) | 3.97e-4 |
| Hammer (butt + shank + head) | 17.04 | 6.36e-5 | (−9.5, 70.8) | (−173, 131) | 2.5e-3 |
| Damper lever | 13.18 | 5.668e-5 | (−4.9, 39.8) | (−196, 129) | 4.9e-3 |

Merged bodies (derived): hammer = butt 7.58 g + shank 1.66 g (701 kg/m³ × 93 mm × 25.5 mm²) + head 7.8 g;
wippen = wippen 9.51 g + backcheck 1.92 g + backcheck wire 3.30 g.

Frame resolution: key, wippen, jack and damper frames parallel to the world at zero angle; butt frame too,
shank rotated +90° in it. This places the hammer at −0.471 rad at rest, on the published rest-rail contact,
with a 48.2 mm blow — matching the regulation target without adjustment.

## Springs (Table A.15, §A.4)
Jack 0.0069 N·m/rad (θ0 0.40); butt 0.98e-3 N·m/rad (preload derived); damper 0.0574 N·m/rad (θ0 0.70);
bridle strap f = 3.47e7 Δ³ + 1.84e5 Δ² − 63.45 Δ, L0 = 45.5 mm.

## Contacts (Table A.12): F = a x e^{bx} + c x, loading and unloading fits, tanh blend (α = 2000 s/m, estimated)

## Regulation targets (Steinway TRG via Masoudi §4.2.3)
Key dip 10.5 mm, blow 48 mm, backcheck 15 mm, lost motion ≈ 1 mm, let-off 2 mm, dampers start moving at
about half the hammer travel.

## Design additions (estimated)
Backcheck felt position on the wippen, bridle-wire anchor, sustain lift rod. No Yamaha U1 measurements are
published; the U1 string scale is estimated (C4 L = 0.53 m, d = 1.05 mm).
