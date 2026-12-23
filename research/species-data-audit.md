# Creatinine and vitamin B12: source audit and resistance-bound check

This update imports comparison observations; it does not change diffusivities, the 1D solver, Sherwood closures, calibration nodes, or resistance extrapolation.

## Imported zero-net-UF observations

All observations live in `docs/species-data.js`, except the existing HF1000/HF1400 points in `docs/species.js`. Each record retains device identity, both flow rates, net UF, source URL, page, species, and uncertainty provenance. These are comparison data, never new fit targets.

| Manufacturer | Devices | Conditions imported | Source |
|---|---|---|---|
| B. Braun | xevonta Hi 15/18/20/23 | Qb 200/300/400, Qd 500, UF 0 | Manufacturer factsheet, 11/2023, p.2 |
| B. Braun | Diacap Pro 13H/16H/19H and 13L/16L/19L | Qb 200/300/400, Qd 500, UF 0 | Manufacturer German brochure, high/low-flux tables, pp.3–4 |
| Nipro | Elisio 09H/11H/13H/15H/17H/19H/21H/25H | 200/500, 300/500, 400/500, 400/800, 500/800; UF 0 | MM-1764 IT, 27Apr2022, p.14, note 5 |
| Nipro | Elisio 11M/13M/15M/17M/19M/21M | Same five flow pairs, UF 0 | Same document p.15, note 5 |
| Nipro | Elisio 11L/13L/15L/17L/19L/21L | First four flow pairs above, UF 0 | Same document p.16, note 5; final B12 row pending verification |
| Fresenius | FX classix 50/60/80/100 | Qb 300/400, Qd 500, UF 0; unavailable 400-flow FX50 values omitted | Manufacturer FX classix brochure, 08/2014, performance table |
| Baxter/Vantive | Theranova 400/500 | Qb 200–600 at Qd 300/500/800, UF 0 | Vantive datasheet, aqueous clearance table, p.3 |
| Baxter | Polyflux 140H/170H/210H | Reported HD rows at Qd 500, UF 0; blank cells omitted | Manufacturer UK Polyflux H brochure, p.2 (cross-checked with GBU-RC36-200012 v1.0, 12/2020) |
| Baxter | Prismaflex HF1000/HF1400 | Existing Qd 17/42/67/133, Qb 100/200, UF 0 | Existing USMP/MG120/14-0004(2), 03/16, p.3 |

Total: 41 devices, 178 observations per species (356 across creatinine and B12), including the eight existing observations per species. Manufacturer ±10% tolerances are retained for Theranova and Polyflux; existing HF tolerances remain ±10% creatinine and ±20% B12. Other newly imported rows have explicitly assumed ±10% comparison bands, not measured uncertainty or confidence intervals.

The Nipro European 2022 UF=0 values differ from an older US brochure. The latter explicitly uses UF=10 in the clearance footnote. These editions must not be mixed. The species comparison source is shown separately from the pre-existing urea catalogue source.

## Located but excluded from zero-UF comparison

Current Japanese Nipro ELISIO-HX brochure: UF=10. Adult Medica SmartFlux EN brochure: HFP and LFP tables explicitly UF=10. Those observations are retained with their actual protocol and surfaced as excluded, rather than relabelled UF=0 or described as absent. This does not rule out other source editions at UF=0.

Other catalogue families still require source-specific extraction; this audit is not a claim that the entire 242-device catalogue has been verified for all species. No original Excel/datasheet directory was present in the current workspace or found by the Library title search. The source URLs above were checked directly. Missing datasets remain labelled as not imported, never as proof that no published observations exist.

## Why B12 Radd reaches zero

The fit is performed only on HF1000, water, Qb=100 mL/min, zero net UF. HF1400 and every other device receive the same Radd(Qd); no HF1400 B12 observation is fitted.

The local diffusive barrier includes all four terms:

Rtotal = Rfeed-film + Rintrinsic-membrane + Radd + Rdialysate-film.

kd = Shd Dd / dh,d; dh,d = 2(rd - ro), with equivalent annular geometry.

At Qd=100, B12 Radd = 26165.106889 s/m, not zero. At Qd=133, it is zero and remains zero in the current high-flow extrapolation. This is the nonnegative fit constraint, not a physical demonstration that bundle effects disappear.

For HF1000 Qb/Qd=100/133, the current Shb=4.36 and Shd=3.66 give zero-Radd clearance 62.714535 mL/min, slightly below the nominal target 63. Adding a nonnegative resistance can only reduce the clearance, so the algorithm returns the bound Radd=0, preserving a -0.45312% nominal residual. This lies within the datasheet's ±20% tolerance but does not independently validate the model.

At that point, mean resistances are approximately:

| Term | s/m |
|---|---:|
| Feed film | 117689.562 |
| Intrinsic membrane | 266242.707 |
| Dialysate film | 85082.406 |
| Additional residual | 0 |

Changing only Shd to 9.85 reduces the dialysate film to 31614.376 s/m. The zero-Radd clearance becomes 65.992124; a new HF1000 nominal fit then requires Radd about 48595.711 s/m to recover 63. This sensitivity calculation was not substituted into the deployed calibration.

Consequently Radd is conditional on film closures, assumed membrane diffusivity, geometry, hydraulic representation and the target. It is not a separately measured device property. The existing membrane Deff is obtained from pore-fluid diffusivity × porosity × hindrance / tortuosity, not independently measured for each solute/material. Urea additionally retains global reference normalisation, whereas the two new solutes use the direct conservative scalar solver. Absolute fitted residuals must therefore be interpreted with these formulation differences in mind.
