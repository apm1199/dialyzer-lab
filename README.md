# Dialyzer Lab

English static research app for urea clearance and pristine-membrane design exploration. Developed from experimental data collected by Hematica during in-vitro CVVHD experiments. The reference test module is Baxter Prismaflex HF1000. Published from `docs/` with GitHub Pages. Developed by Antonio Pio Mantovan; experimental validation activities in collaboration with Hematica. Logo is the unchanged symbol supplied by the user. Public contacts are included in the page footer.

## Run and verify

Serve `docs/` with any static server. No build dependencies. Run `node --test tests/*.cjs` for the reference model, conservation, physical limits, property sensitivity and axial-refinement checks.

## Reference model

`docs/model.js` uses a shape-preserving effective-diffusivity correlation on 0–133.33 mL/min. Fluid-specific equivalent factors are identified by inversion of the countercurrent exchanger relation, then interpolated. The zero-flow limit is imposed; low-flow blood predictions lack validation data. Imported CSV datasets use their own direct KoA interpolation. Dataset-node reproduction and leave-one-out checks are implementation/internal checks, not independent experimental validation.

## Membrane design explorer

`docs/design.js` solves approximate steady 1D coupled hydraulics and conservative solute transport with 100 axial cells. Geometry sets inner area, cylindrical membrane length, equivalent fibre count and dialysate annulus. Material diffusion uses Dbulk × porosity × hindrance / tortuosity. Intrinsic permeability is either supplied or derived from Lp × pore viscosity × thickness (all converted to SI). Cylindrical Darcy flow and Poiseuille pressure losses generate local filtration/backfiltration with equal feed inlet/outlet flow, hence zero net UF.

Blood uses a constant viscosity or a nominal-wall-shear Carreau–Yasuda approximation. Default constants: mu0=0.0225 Pa s, muInf=0.0022 Pa s, lambda=0.11 s, n=0.392, a=0.644; Hct=0.35 and plasma/RBC water fractions 0.93/0.72. These are model assumptions, not new fitted measurements. Film Sherwood defaults are 4.36 (feed) and 3.66 (dialysate); the annular and blood closures are simplified and adjustable.

A retained reference resistance Radd=lc_ref(1/Dapp_ref−1/Deff_ref) accounts for unresolved effective transport. Membrane resistance becomes lc_new/Deff_new+Radd; fluid film resistances are added in series. The integrated convection–diffusion flux uses the stable Bernoulli function B(z)=z/expm1(z), with freely sieved urea. Axial finite-volume balances include upwind advection and molecular diffusion, including internal dialysate reversal. Adsorption, fouling and oncotic pressure are omitted.

Raw 1D clearances are inverted into equivalent KoA values. The ratio KoA_1D,new/KoA_1D,ref scales the calibrated reference KoA before conversion to final clearance and global outlet concentrations. Identical reference properties reproduce the reference curve by construction. This is calibration preservation, not validation of new membrane geometries or operating conditions. Raw solver profiles in JSON are diagnostics and are not the final calibrated concentration profile.

The interface has Clearance and Model & method. Standard mode exposes the filter, active fibre length, fluid and inlet/dialysate flows. Effective area and membrane permeance are displayed from the preset. Commercial presets use the declared area and derive an equivalent fibre count as A / (π dᵢ L), retaining source-reported counts as metadata. Research requires a separate password unlock using the current site password. Its single panel contains geometry, a specified-count override, membrane and fluid properties, Sherwood studies, apparent diffusivity, additional resistance and internal calibration checks. The browser gates are client-side navigation controls. Selectable clearance tables and the two-filter plot comparison remain available. The 33 mm internal-bore button applies an explicit scenario to the current filter; preset bores and the historical calibration use their own geometry. The model still requires active fibre length and bore, and rejects bundles that do not fit the housing. The legacy CSV interpolation engine remains available in model.js, but the user interface no longer fits imported clearances. No transient-model page is exposed because no transient measurements are available. Core legacy time-response utilities remain unused by the UI.

Theme: warm white, navy typography, teal details and red comparison accents. The header uses the supplied full Dialyzer Lab logo on desktop and its monogram on narrow screens. The footer renders the original logo in white through CSS. Hematica appears on the login page, header and footer, using official dark and white complete logos from https://www.hematica.it/. DISAT address: Corso Duca degli Abruzzi 24, 10129 Torino; campus entrance Corso Castelfidardo 39.

## Extended flow inputs (0.5.0)

Scope: pristine hollow-fibre membranes, urea, CVVHD, zero net UF. The design engine accepts finite nonnegative Qd and positive feed flow, subject to solver admissibility. Beyond Qd=133.33 mL/min, the unresolved HF1000 resistance decays exponentially to zero. The scale is −Radd/Radd' at the endpoint, so both value and slope match the existing correlation. Effective diffusivity approaches the reference material diffusivity; eta is held constant at its endpoint. Both 1D solves use actual Qd, and the conductance ratio transfers geometry/material/flow sensitivity. No clearance or KoA from another dialyzer enters a prediction. Manufacturer clearances are external checks only.

The reference preset interpolation remains unchanged and rejects extrapolation. Extended conditions automatically enable the design model. Numeric flow input has no preset maximum; the slider starts at 1000 mL/min and expands if needed. Imported datasets retain measured-domain restrictions. This is an explicit continuation assumption, not universal predictive validity. Unknown membrane properties must remain labelled assumptions. Axial diffusion uses a shared face coefficient for both neighbouring cells, including changing aqueous fractions in blood, to conserve solute at high flow.

## Browser entry gate (0.6.0)

The entry page checks a SHA-256 password fingerprint in the browser and opens the entire calculator after a matching password. The supplied password is not stored verbatim in source. Model scripts load only after entry; sessionStorage retains access for the current tab up to eight hours. Sign out clears the local session. This intentionally matches the thesis master-page interaction. It is a browser UI gate, not server-side authorization: GitHub source/history and directly addressed static assets remain public. It must not be represented as a private hosting boundary. Robots directives request no indexing but do not enforce access control.

## Standard and Research interface (0.7.0)

The numerical engines model.js and design.js are unchanged. Standard inputs are Qb, Qd, area, fibre length, inner diameter, thickness and Lp plus fluid. Research mode exposes the remaining material/fluid/film/rheology/grid parameters. Switching modes preserves values; retained advanced overrides are declared. Inactive fluid/rheology fields are hidden, while the unused hydraulic input is disabled. Kwater and Kbulk are displayed together. Concentration, removal and local diagnostics are secondary outputs.

Manufacturer clearance is an optional post-prediction comparison in checks.js, with an explicit concentration basis and a user confirmation of matching conditions. It is never passed to the solver. The Validation subtab contains HF1000 calibration reconstruction and xevonta Hi18/Hi20/Hi23 manufacturer cross-checks at Qd=500 mL/min and Qb=200/300/400. Reference versus external cases, assumed properties and test-basis limitations are stated. No changes to the HF1000 calibration were made.

Version 0.7.1 labels water/blood inlet flow explicitly in Standard mode. Detailed membrane/module and film inputs remain editable in Research mode. Feed-side Sherwood is 4.36 and dialysate-side Sherwood 3.66. The HF1000 calibration data are unchanged; the reference-normalised 1D denominator uses the updated default feed closure. See the membrane and Sherwood audit for verification.

## Filter catalog, geometry and comparison figures (0.8.0)

`docs/catalog.js` holds 207 sourced device entries (189 selectable blood dialyzers and 18 unsupported special devices) extracted from the supplied manufacturer archive and compiled workbook. Application groups distinguish acute AKI/CRRT from chronic intermittent HD; the solver itself remains zero-net-UF CVVHD for every preset. Selecting a preset resets material/numerical assumptions to reference values and preserves inlet feed and dialysate flow and the selected fluid. Missing active fibre length is never replaced by housing length. Source filenames, pages and missing-property assumptions are displayed and exported. Lp derived from KUF/area is a device test coefficient, often measured using blood, and is not automatically an intrinsic pristine-water permeability.

Standard mode permits an explicit integer fibre count. Zero means derive count from area. With a specified count, the effective inner area is Nf*pi*di*L; the area field is computed. In Research mode, a positive internal module diameter sets rd=Rshell/sqrt(Nf), with packing inferred. At zero diameter, packing sets Rshell=ro*sqrt(Nf/packing); count alone does not determine annular spacing. All hydraulics and cell exchange areas use the consistent derived area.

Gross filtration fraction is sum(max(Jv_i*A_i,0))/Qb,in, using total blood/water inlet flow rather than plasma-water flow. It is displayed in percent alongside aqueous clearance; Kbulk remains under secondary results. Both clearance and gross fraction can be plotted against Qd. At Qd=0 the existing hydraulic solve is bypassed, so FF is unavailable rather than fabricated as zero.

Validation offers manufacturer comparison points at each documented Qd. Explicit nonzero-UF benchmark points are retained as provenance in the catalog but excluded from this zero-UF comparison. Missing QF is disclosed. White whiskers use documented manufacturer tolerances; red whiskers use a user-requested assumed +/-10% comparison band where none is supplied. None are statistical confidence intervals. Clearances and bounds never enter predicted filter properties or the solver.

Prediction and Validation figures can be downloaded as a standalone SVG or 2100x1410 PNG. Exports include filter identity, operating conditions, predicted curve, nominal manufacturer points, error bars and the distinction between assumed bands and reported tolerances. There are no chart-library, network or backend dependencies for image export.

The primary response chart uses a dashed marker at the currently selected Qd, rather than at the calibration endpoint. Its annotation and both image exports update with the selected dialysate flow. All public calibration attribution identifies Hematica in-vitro CVVHD experiments. HF1000 is retained only as a test module/filter identity, not as the supplier of calibration data.



## Protocol audit and two-filter comparison (0.9.0)

Validation now admits only documented aqueous, zero-net-UF urea tests for CVVHD-compatible devices: ST60/100/150 (11 points) and HCD015/025 (8). All 19 manufacturer tests use saline; the solver uses water properties, explicitly stated. Blood-test data and unknown clearance media are excluded. Blood references in KUF methods are never used to infer the clearance medium. Eligibility is independent of prediction error and ±10% display bands. ST curves vary Qd at fixed Qb, HCD curves vary Qb at fixed Qd. Each graph identifies physical inputs, assumed properties and sources. Internal reference reconstruction is separated under Research checks.

Only the 17 documented CVVHD presets are selectable; other entries remain catalog-identifiable. Custom research design inputs remain available. Blood mode is a numerical extension, while external validation always uses water.

Standard mode displays fibre count immediately. Estimates are labelled calculated, with assumed active length disclosed. A checkbox enables a measured/specified count and recomputes area consistently. The supplied workbook has Number of fibers headers but empty B.Braun/Baxter data cells. A separate reported-count table documents HF1000=7500/HF1400=9500 from Clark, Membranes for CRRT p.15 (data attributed to Baxter), and xevonta Hi18=11000 from Poorkhalil et al., DOI 10.1111/aor.13355, Table1. These are not relabelled as manufacturer datasheets or generalized to other variants. The Hi18 count is retained as literature information, not forced into geometry without confirming active length and nominal area consistency.

The main graph compares two model predictions under shared flow, fluid, film and numerical settings. A uses edited inputs; B retains its physical membrane preset and assumptions. White denotes A, red B. The adaptive Qd marker, both curves and identity labels are included in image exports; B inputs/results are included in JSON. Manufacturer clearance never enters this calculation.


## Availability correction (0.9.1)

Commercial HD/CRRT indications no longer disable physical presets. All189 blood-dialyzer catalog entries and the HF1000 reference can be selected for calculation and filter comparison under the software's CVVHD zero-net-UF conditions. Specialty water filters/plasma separators/adsorbers remain outside the urea model. This is numerical exploration, not a declaration of a device's clinical indication.

Manufacturer comparisons are a separate gate: only an explicitly documented saline urea-clearance test with QF=0 is admitted. KUF blood-test conditions are never assigned to the clearance test. Unknown medium remains unverified, without making the physical filter unavailable. Dataset eligibility does not depend on its commercial category, accuracy relative to a10% band, or the presence of a CVVHD label. HF1000 is now selectable as either filter A or B.

## Catalog and accuracy audit (0.9.2)

Medtronic and Nephros are removed from selection at the project owner's request. B. Braun, Fresenius and Nipro saline-clearance medium is recorded as owner-confirmed rather than misrepresented as explicit workbook evidence. Theranova aqueous zero-UF and ST saline zero-UF observations are available. Nonzero-UF and unknown-medium observations remain outside the validation selector. Eligibility never depends on prediction error. The validation page reports fixed ±10% coverage and links the complete CSV audit; run `node scripts/audit-clearances.cjs` to regenerate the main audit. The report includes an additional controlled comparison explaining the7,500-fibre question. Equations and coefficients are unchanged.

## Fixed module diameter (0.9.3)

Design calculations now assume40mm internal module diameter, exposed in Research mode. Fibre count determines equivalent dialysate radius and packing. Enter0 to use prescribed packing. `DialyzerDesign.designDefaults` holds the new design default; `defaults` retains the original reference-normalisation geometry so calibration and numerical coefficients are unchanged. Catalog properties load before physical validation, allowing users to correct an invalid assumed module geometry in Research mode. Invalid predictions are reported explicitly; validation retains their observed data and reports calculated and noncalculable counts separately, with no automatic diameter fallback or interpolation across failed curve samples. Updated audit:304 of358 calculated eligible points within10%, with3 additional eligible points not calculable. See reports/sureflux-03l-compatibility.md for the03L source review.

## Visible HF presets, audit colours and transport metrics (0.9.4)

Baxter Prismaflex HF1000 and HF1400 are explicit catalog presets in Clearance, comparison and Validation. Quick-select buttons on the Clearance page select their acute/CRRT group. Manufacturer geometry and saline zero-UF urea observations are linked to the official Baxter HF-series specification sheet. Reported fibre counts7500/9500, length218mm and total KUF35/46 are sourced separately from Clark's technical presentation, p15, which attributes the data to Baxter. Derived area uses reported count and rounded fibre dimensions; nominal area is retained as metadata. The Hematica reference case remains separate. No manufacturer observation enters solver fitting.

All three filter selectors show orange for partial disagreement and red for total disagreement with the fixed10% comparison criterion. Text labels provide the same information when native option colours are unsupported. Unavailable calculations, incomplete calculations and missing comparable data remain distinct. These are preset audit flags under stated physical assumptions, not clinical compatibility or an assessment of arbitrary Research overrides. Eight new HF observations bring the eligible total to369, with366 calculable and312 within10%.

The expandable urea transport panel reports final equivalent K0A, NTU, effectiveness, extraction ratio and capacity ratio. The signed local Pe profile uses the already-computed Jv and film-plus-membrane permeability of each cell before reference normalisation. The convective urea sieving factor remains an assumption of1. The optional manufacturer K0A comparison requires matched inlet/dialysate flow, aqueous fluid and zero UF; comparison values cannot enter prediction. Diagnostics and comparison conditions are included in JSON exports. Versioned entry assets are updated so the loader requests the new modules.

The website CSV download remains the explicitly labelled v0.9.3 archive. A regenerated full audit is written to ignored reports/local-clearance-audit.csv and is not automatically republished. Current selector flags and global counts include the new publicly sourced HF presets.


## Geometry provenance (0.9.7)

Preset values, reference assumptions, derived fibre counts and edited inputs are shown separately. Total module length is only an upper bound on active fibre length; it never replaces it in the transport equations. HCD015/HCD025 remain selectable but require active fibre length before prediction. The 40 mm internal module diameter remains a project assumption. Agreement with clearance observations does not verify geometry.

Supported blood/dialysate hollow-fibre presets remain available independently of brand. Comparison eligibility uses individual observations explicitly reported at zero net UF, treated as water under the project convention; original source medium descriptions remain in details. Unknown/nonzero UF observations do not enter comparisons. The downloadable CSV is a historical archive, not the current geometry audit.

## Online geometry and hydraulic definitions (0.9.8)

Public model-specific sources replace reference lengths for Clearum HS13/15/17/20/22 (FDA K193542), Polyflux 140H/170H/210H (same submission, predicate table), Diacap Pro 13H/16H/19H (FDA K170574), and Theranova 400/500 (Lorenzin et al., doi:10.1159/000489993, Table 1). Counts and field-specific source links are retained; Clearum uses the reported minimum internal diameter as an equivalent bore. No geometry is transferred to similar product names.

Commercial catalog Lp inputs are interpreted as permeance normalised to inner exchange area. Thus k = Lp_SI × mu_pore × ri*ln(ro/ri). The original reference retains its planar convention k = Lp_SI × mu_pore × wall_thickness. Research exposes the convention; intrinsic Darcy input bypasses this conversion. Blood-measured KUF/A remains an equivalent hydraulic input and does not become a measured pristine-water permeability. Source KUF, nominal area, entered Lp, geometric area and equivalent Darcy k are shown separately. Qb/Qd never adjust Lp automatically. Manufacturer clearance values never set these inputs.

## Shared module hydraulic conductance (0.10.2)

Commercial presets and the default catalog comparison use an assumed module hydraulic conductance of 35 mL/(h·mmHg). On preset load the solver divides it by the model inner area to obtain Lp. Subsequent manual geometry edits retain the entered Lp. Research mode can load measured water profiles explicitly. Product KUF and manufacturer clearance observations do not set the assumed conductance. The historical reference retains its original parameter.

## Reduced-model audit (0.11.12)

- Both branches solve the same steady 1D hydraulics and scalar balances. The bundle branch changes the additional membrane resistance and accepts nonzero net ultrafiltration. Lumen pressure loss uses a tube closure. Dialysate pressure loss uses an equivalent annulus. Axial and transverse bundle permeabilities have no solver input in this version. Membrane Darcy permeability is a separate quantity derived from area-normalised permeance, viscosity and cylindrical length (or planar thickness if specified).
- Geometry uses the effective wetted inner area. The equivalent count is A / (π dᵢ L), dialysate radius is D_case / (2 √N), and packing is N (dₒ / D_case)². With prescribed packing the radius is rₒ / √packing. A documented, explicitly selected count takes precedence and determines model area. Catalog area and geometry-derived area can differ.
- The scalar solver includes lumen and dialysate film resistances, membrane resistance and a local exponential advection–diffusion closure. The displayed Radd and Dapp belong to this calculation. The site inverts the Michaels countercurrent relation for apparent K₀A, scales it by the calibrated HF1000 reference divided by its raw 1D result, then uses the forward equation for displayed clearance. Above 133.33 mL/min, the global HF1000 correction still applies in both branches. The zero-net-UF exchanger relation with an equivalent effluent flow at nonzero UF is an approximation.
- The fibre branch interpolates reference diffusivity and continues its added resistance exponentially above 133.33 mL/min. The bundle branch interpolates its CFD anchor resistance over feed flow and UF at 500 mL/min. The outer feed-flow values are clamped, including below 200 mL/min. Its other dialysate flows use an empirical continuation. Two sources of flow dependence therefore enter the final bundle prediction.
- Catalog agreement is an external comparison with a reference-normalised transfer. For an independent check on a target dialyzer, reserve its clearance measurements for assessment and document whether geometric or hydraulic inputs were selected using the same measurements. All urea results retain the historical HF1000 normalisation. The species-specific branches added in 0.14.0 instead use their conservative scalar solution directly with their own HF1000 manufacturer calibration.
- The catalog includes 19 SmartFlux entries. The adult HFP120 public blood comparison is separate from zero-UF aqueous manufacturer comparisons. The manufacturer's pediatric zero-UF measurements are recorded with their stated tolerances and an unspecified test fluid. Most SmartFlux variants require documented active length before calculation. The twelve Bellco Phylther HF G/SD entries were already in the catalog.
- Follow-up model work can compare the raw solver with the reference-normalised outputs across hydraulic closures using measured axial and transverse bundle permeabilities, when available. Compare pressure drops and local transfer before attributing changes in clearance exclusively to membrane resistance. Keep target-device clearance as a held-out check when integrating future results.


## Hydraulic reference correction (0.13.0)

Commercial presets use two positive axial-resistance scale factors identified from the project-supplied Phylther HF17SD water CFD drops at Qb/Qd = 300/500 mL/min, net UF = 0, active length 241 mm. Targets over the active fibres are 2715.852 Pa and 4227.946 Pa. Identification uses the current reference preset (1.7 m² inner area, 200 µm bore, 30 µm wall, 39.5 mm equivalent case bore and area-derived fibre count). The fitted multipliers are approximately 1.00368783 for the lumen and 0.35364308 for the dialysate. They enter the coupled hydraulic solve, pressure reconstruction and scalar calculation. Original normalisation geometry and unscaled reference calculations remain internal calibration definitions.

This is identification against one CFD reference, with transfer to other flows, fluids and devices assumed. The CFD reference is distinct from an independent hydraulic measurement. Research can edit the factors. Header drops are excluded from active-fibre pressure and TMP. Optional header losses entered at the selected flow are added to port-to-port drop estimates only. No universal header-loss fraction is imposed.


## Geometry and solute branches (0.14.0)

Documented internal module diameters remain model-specific and are never changed to force a packing band. Missing bores are estimated as `Dcase = (din + 2 delta) sqrt(N/0.5)`, with `N = Aeff/(pi din L)` unless the user overrides the count. This is a declared 50% packing scenario, not a measured diameter. HF1000 is approximately 38.50 mm and HF1400 approximately 43.44 mm under these inputs. Known Phylther/FX60/Clearum/Multiflow values are retained. The previous 42 mm xevonta assumption is superseded by this explicit fallback. Missing active lengths remain missing. Research can override the bore, prescribe packing with zero bore, or keep automatic 50% estimates while editing geometry. The original urea calibration geometry is unchanged.

`docs/species.js` adds creatinine and vitamin B12 in water, equivalent-fibre mode, zero net UF. These branches do not reuse urea resistance or global normalisation. They solve the existing hydraulics and conservative scalar equations using species-specific diffusivities, and identify nonnegative Radd from HF1000 nominal manufacturer saline clearances at Qb 100 mL/min:

| Qd (mL/min) | Creatinine K | Vitamin B12 K |
|---|---:|---:|
|17|16.5|16.2|
|42|41|36|
|67|61|48|
|133|84|63|

Source: Baxter PRISMAFLEX HF series, USMP/MG120/14-0004(2), 03/16, CVVHD clearance table. Manufacturer tolerances are ±10% for creatinine and ±20% for B12, not statistical confidence intervals. Bulk diffusivities measured at 37 °C are (1.171 ± 0.005)e-9 and (0.419 ± 0.011)e-9 m²/s (A. Broek, thesis, Chapter 5, Table 1, p.107). Their use in the pore fluid with existing porosity/tortuosity/hindrance is an assumption. No temperature model or measured species-specific membrane selectivity is introduced.

Bisection identifies each Radd at a frozen reference geometry and hydraulic closure. PCHIP interpolates apparent membrane permeability, including zero at zero Qd. As in the original branch, the terminal derivative is the final secant; an exponential Radd tail matches the endpoint value and derivative when positive. A zero terminal Radd stays zero. All continuation beyond 17–133 mL/min is explicitly extrapolated, and changed Qb/filter/physical inputs are unvalidated transfers. A target above the zero-Radd limit is retained as a constrained calibration residual, not fitted with a negative resistance. For B12 at Qd 133, Radd=0 gives approximately62.7145 mL/min against nominal63.

HF1400 data (Qb200; same Qd nodes) are reserved for a separate-device comparison: creatinine16.6/41/65/114; B1216.5/38/55/84. Their observations never affect prediction. With current assumptions, absolute errors are below2.2% and4.0% respectively. This four-point same-family check is not independent validation across brands. Other filters remain selectable for numerical exploration; missing imported solute-specific observations do not imply absent literature data. Dropdown audit colours and Model & method tables use only the selected solute.

No new-solute blood or homogenized calibration is available. The B12 binding reference (Obeid et al., Clinical Chemistry52,263–269,2006; DOI10.1373/clinchem.2005.057810) identifies haptocorrin and transcobalamin carriers. A transcobalamin-bound fraction is not free B12. No universal free fraction, dissociation constant or binding-kinetic model is inferred from carrier percentages. Saline-calibrated Radd does not represent protein binding.

Validation:78 unit tests, plus a DOM integration check of species switching, source-specific tables, two-filter curves, geometry overrides and switching back to urea.


## Search, multi-solute plots and local resistance diagnostics (0.15.0)

Search fields supplement, rather than replace or rewrite, native selections. Partial, case-insensitive, accent-normalised words are matched across filter names and brands. Vitamin/vitamina/B12 and creatinine/creatinina aliases are accepted. Search results require explicit selection and support keyboard navigation.

The main clearance plot can overlay one, two or three solutes for the same filter. An optional second filter remains available, giving up to six labelled curves (solid A, dashed B). Each additional curve uses its own stored/default diffusion inputs and the same filter geometry and operating flows. The primary metrics and sidebar continue to refer to the selected primary solute. Unsupported blood or homogenized curves for new solutes are explicitly unavailable. Urea keeps historical global normalisation whereas creatinine/B12 remain direct scalar fits; this is an exploratory overlay, not a harmonized comparative validation. Downloads preserve the curve legends and subscripts.

The sidebar now exposes bulk-water diffusivity, assumed material effective diffusivity, apparent membrane diffusivity and calibrated added resistance. Research decomposes the local barrier into feed film, intrinsic membrane, Radd and dialysate film; these are arithmetic cell means, not an inverse global K0A. This diagnostic never changes numerical inputs or calibration. For HF1000/B12 at Qb100/Qd133, the zero Radd limit still includes about117690s/m feed film,266243s/m intrinsic membrane and85082s/m dialysate film. Changing only dialysate Sh from3.66 to9.85 reduces that film to31614s/m and changes zero-Radd clearance from62.7145 to65.9921mL/min. Thus zero Radd does not remove bundle-side transport, and residual Radd is conditional on film, geometry, material and hydraulic closures.

Custom/modified filters expose effective area and water Lp in Standard mode, starting from the previously loaded preset. Source bores and detailed assumptions remain available in Research. Feed/dialysate labels share one style; flow variables carry an overdot and appropriate indices. Presentation-only notation formatting covers dynamic HTML, SVG plots and exports; machine-readable JSON keys are unchanged.

A fourth Model & method page, Model and data sheet comparison, selects any catalog device and draws the three water/equivalent-fibre clearance responses at matching manufacturer zero-UF test conditions. Imported observations retain their actual tolerance bands. Creatinine/B12 observations are currently imported only for HF1000/HF1400; missing data are labelled, never replaced with urea observations. Source-observation gaps do not imply absent published data. Missing geometry remains a calculation gap. Calibration reconstruction and external-device checks retain separate labels.

Validation:80 numerical/unit tests, plus DOM integration checks for partial/alias search, a six-curve overlay, per-solute diffusion/resistance values, Custom area/Lp inputs, typography, and all three data-gallery plots with explicit missing-data and missing-geometry states.

## Membrane-property sensitivity (0.16.0)

Elisio 19H selects its documented clean-water permeance; the remaining temperature uncertainty stays visible. Research → Membrane properties compares entered inputs with the shared module-conductance scenario, porosity0.50 at tau=sqrt(2), and a user-selected diffusive hindrance. It holds the reference calibration fixed and displays reported B12 sieving separately from the diffusive input. Trials do not mutate calculator inputs. Reproduce the archived comparisons with `node research/check-membrane-properties.cjs`; see `research/membrane-property-check.md` for sources and limitations.
