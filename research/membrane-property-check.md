# Membrane property check — 0.16.0

The production change is limited to automatically selecting the product-matched Elisio 19H clean-water permeance: 2.60e-10 m/(Pa s) ±3%, equivalent to 124.78975462044 mL/(h mmHg m²). The measurement temperature is unresolved. The source is Karabelas et al. (2024), section 4.3.2, https://doi.org/10.3390/membranes14090200. The source was already available as a manual Research profile; its preset flag was previously absent. This value is not extended to other Elisio sizes or to M/L membranes.

Other verified defaults remain unchanged: Polyflux 210H 312 and Theranova 500 636 mL/(h mmHg m²), water at37±1°C, Voigt et al. Table1, https://doi.org/10.1038/s41598-019-42783-w. FXCorDiax800 276 is retained as a manual scenario because the documented specimen has different geometry from the current preset. XevontaHi retains217 with its documented family/area-basis/temperature qualifications. No new porosity is inferred from Lp or manufacturer clearance.

## Controlled sensitivities

The baseline keeps transport tortuosity factor sqrt(2), porosity0.5205 and diffusive hindrance1. A separate scenario imposes porosity0.50 and tortuositysqrt(2). Another applies a user-specified diffusive hindrance, default0.75. The comparison also reconstructs the former shared module-conductance assumption35 mL/(h mmHg), divided by the actual inner membrane area.

Porosity and transport tortuosity are independent inputs unless a specific closure is imposed. Under Deff/Dbulk=epsilon/tau and Bruggeman Deff/Dbulk=epsilon^(3/2), tau=sqrt(2) would imply epsilon0.5. The production calibration has not been silently changed to this closure. The geometric path-length ratio and the transport tortuosity factor must not be interchanged without checking their definitions.

For Elisio19H Qb/Qd300/500, water, equivalent fibre, zero net UF, porosity0.5205, tau=sqrt(2), hdiff1:

| Solute | Former35-module assumption | Measured-water Lp | Manufacturer nominal |
|---|---:|---:|---:|
| Urea |282.763|285.793|280|
| Creatinine |246.488|252.396|268|
| Vitamin B12 |160.788|168.858|195|

Clearances are mL/min. Urea manufacturer observations retain their existing catalogue edition; species observations have their own source-specific edition. Cross-solute comparisons therefore retain the existing provenance distinctions.

For B12, changing only porosity to0.50 with tau=sqrt(2) gives166.912 mL/min. Keeping porosity0.5205 and setting diffusive hindrance0.75 gives154.237. These are exploratory sensitivities, not fitted membrane properties. Lowering a diffusive hindrance below1 cannot explain this particular remaining underprediction. The reference added-resistance curve, Sherwood values and bulk diffusivities are held fixed in every row.

Among174 external-to-calibration comparison points for each new species, creatinine within±10% changes132→133 and B12 remains52. This single hydraulic correction does not establish broad B12 transferability.

## Sieving evidence

The Research panel displays manufacturer SC separately: Nipro ElisioH B12~0.989, M0.880, no value imported forL. Source: MM-1764 IT27Apr2022, pp14–15, note7; Qb300, UF60 mL/min. The note does not identify the SC test medium. Theranova400/500 and PolyfluxH B12SC1 are also retained with manufacturer-source plasma-test provenance. Sources are linked from the panel.

No SC is substituted into Deff or clearance. The existing membrane convective closure assumes freely transported solute. Implementing selective convection would require a distinct coupled membrane closure and reassessment of the reference fit; this update does not claim that such a closure has been validated.

## How to reproduce

Run `node research/check-membrane-properties.cjs`. The exact output is archived in `research/membrane-property-check.csv`. The web interface adds Research → Membrane properties · clearance sensitivity, with a trial hindrance input, matched-flow datasheet comparisons and JSON export. Trials do not change the main calculator inputs. A changed input clears the trial result; custom inputs do not assert matched manufacturer validation.

## Morphology qualification

A thin hollow-fibre wall does not determine tortuosity or demonstrate electrospinning. PES dialysis fibres have been fabricated by dry-jet wet spinning and phase inversion with distinct selective and support layers; see the primary study https://doi.org/10.1016/j.memsci.2006.12.036. No specific manufacturing route or measured tortuosity is newly assigned to a commercial preset here.
