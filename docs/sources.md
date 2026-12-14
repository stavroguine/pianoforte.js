# Sources

Every physical value in `src/actions/**` carries a `prov` field whose `source` key is listed here, with a
confidence level: **measured** (value measured on a real action and published), **published** (value from a
manufacturer or reference text), **derived** (computed from measured/published values), **estimated** (our
design, no published value found).

| Key | Reference | Used for |
|---|---|---|
| `hirschkorn2004` | M. C. Hirschkorn, *Dynamic Model of a Piano Action Mechanism*, MASc thesis, Systems Design Engineering, University of Waterloo, 2004. [hdl.handle.net/10012/877](http://hdl.handle.net/10012/877) | Grand action: all masses, inertias, geometry, 13 contact laws, springs, joint friction (Appendix A); regulation procedure and targets (§2.3). Measured on a Boston GP grand action (Steinway design; Steinway & Sons collaborated). |
| `hirschkorn2006` | M. Hirschkorn, J. McPhee, S. Birkett, "Dynamic modelling and experimental testing of a piano action mechanism", *ASME J. Computational and Nonlinear Dynamics* 1 (2006) 47–55. | Journal version of the above. |
| `masoudi2012` | R. Masoudi, *Micromechanics of Fiber Networks Including Nonlinear Hysteresis and its Application to Multibody Dynamic Modeling of Piano Mechanisms*, thesis, University of Waterloo, 2012. [hdl.handle.net/10012/6613](http://hdl.handle.net/10012/6613) | Upright action: masses, inertias, geometry, 15 hysteretic contact laws, springs, bridle strap, friction (Appendix A); regulation of the vertical action (§4.2.3). Measured on a prototype vertical action. |
| `masoudi2014` | R. Masoudi, S. Birkett, J. McPhee, "A mechanistic multibody model for simulating the dynamics of a vertical piano action", *ASME J. Computational and Nonlinear Dynamics* 9 (2014). | Journal version of the upright model. |
| `steinwayTRG` | Steinway & Sons, *World-Wide Technical Reference Guide* (as quoted by Masoudi 2012, §4.2.3). | Upright regulation targets: key dip 10.5 mm, blow 48 mm, backcheck 15 mm, lost motion ≈ 1 mm, let-off 2 mm, damper timing. |
| `steinwayManual` | Steinway & Sons grand regulation / use and care documentation (key dip regulated at .400", range .390–.420"; let-off no less than 1/32" and no more than 1/16"). | Grand key-dip and let-off ranges. |
| `chaigne1994` | A. Chaigne, A. Askenfelt, "Numerical simulations of piano strings. I. A physical model for a struck string using finite difference methods", *J. Acoust. Soc. Am.* 95 (1994) 1112–1118. | C4 string of a grand (length, mass, tension, strike ratio). |
| `askenfelt1990` | A. Askenfelt, E. V. Jansson, "From touch to string vibrations. I: Timing in the grand piano action", *J. Acoust. Soc. Am.* 88 (1990) 52–63. | Timing orders of magnitude used to check the simulation. |
| `stulov1995` | A. Stulov, "Hysteretic model of the grand piano hammer felt", *J. Acoust. Soc. Am.* 97 (1995) 2577–2585. | Hammer felt behaviour (sound model). |
| `leroy2019` | F. Leroy, *Mécanique de frappe d'un piano droit : caractérisation expérimentale et implémentation de son modèle dynamique*, mémoire, EPL, UCLouvain, 2019. | French upright vocabulary (Annexe A). |
| `levander2019` | D. Levander, *Caractérisation expérimentale et validation d'une mécanique de piano à queue*, mémoire, EPL, UCLouvain, 2019. | French grand vocabulary (Renner double escapement). |
| `williams2003` | J.-P. Williams, *Le piano*, Minerva, 2003. | Source of Leroy's upright terminology figure. |
| `reblitz` | A. A. Reblitz, *Piano Servicing, Tuning, and Rebuilding*, Vestal Press. | General regulation practice (cited for orientation only). |
| `design` | Our own design or estimate. | Grand damper, upright backcheck felt position, sustain rod, bridle anchor, touch-weight targets, upright string scale. |

## What is NOT modelled exactly

- The **Steinway Model B** and **Yamaha U1** actions themselves were never measured in a published study.
  The grand action dynamics are those of a Boston GP action (Steinway-designed), regulated to Steinway's
  published ranges. The upright action dynamics are those of Masoudi's prototype vertical action, regulated
  to the Steinway TRG upright values. Instrument-specific string scales are derived/estimated.
- Hammer shank and key flexibility (Hirschkorn reports that rigid bodies match forte blows very well and
  piano blows less well) — on the roadmap.
- The grand damper (underlever + wire) is reduced to a vertically guided slider of equivalent mass.
