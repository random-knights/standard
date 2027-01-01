# AiEDs Methodology

> **CURRENT VERSION: 2.5.1. Versions 1.x are SUPERSEDED and MUST NOT be
> implemented.** 1.x specified a flat 0.30 gCO2e per 1k tokens for every model
> and derived energy backward from carbon. Both are wrong. Implement 2.5.1 (see
> the changelog below and `README.md`). Do not pick up 1.0.0 because it reads
> like a stable base; it is not. 2.0.0, 2.1.0, 2.2.0, 2.3.0, 2.4.0 and 2.5.0 records
> remain valid: 2.1.0 is clarifying, 2.2.0, 2.3.0, 2.4.0 and 2.5.0 are additive,
> and 2.5.1 corrects a label; none changes an existing number.

> **License:** CC BY 4.0 Random Knights, LLC - [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

**Version:** 2.5.1 (AiEDs methodology semver - distinct from repo/MCP server versions)
**Status:** Ratified
**Effective:** 2026-11-19
**Author:** Random Knights, LLC, ORCID https://orcid.org/0009-0006-5066-1693

## CHANGELOG

| Version | Date       | Changes |
|---------|------------|---------|
| Proposed | 2026-11-27 | **AMENDS THE 2026-10-26 PROPOSAL; STILL PENDING OWNER RATIFICATION; NO VERSION BUMP UNTIL RATIFIED.** Owner decision 2026-11-27: section 2.7 no longer waits for a sourced cache-read energy coefficient. No provider published one as of 2026-11-27, so it moves from the open items to future work. The short receipt still counts cache reads as free, labeled as an understatement floor, and when a provider publishes a figure it still enters through section 6. The other open items in section 2.7 stay open. NUMBERS: nothing moves. Every coefficient, constant, table, schema field and ratified record is unchanged, and records, logs and synced receipts keep the section 2.4.1 count. |
| Proposed | 2026-10-26 | **PROPOSED, PENDING OWNER RATIFICATION; NO VERSION BUMP UNTIL RATIFIED.** Proposed version 2.6.0. New section 2.7, THE SHORT RECEIPT: three scope lines (this response, this session, the user's account), each with energy, carbon, water and Tree-Time; comparisons from the account total only, with the section 2.5 constants; one plain basis line. On the short receipt cache-read tokens count as free and plain input, cache-creation and output tokens are charged at the profile coefficients with PUE: an understatement floor, labeled as one, opposite the section 2.4.1 ceiling. No discount coefficient is introduced; a sourced cache-read coefficient is still needed before ratification. One significant figure with a tilde, unit steps, thousands separators. The account total is kept on the user's machine, one hashed entry per session, never sent. NUMBERS: nothing moves. Every coefficient, constant, table, schema field and ratified record is unchanged, and records, logs and synced receipts keep the section 2.4.1 count. |
| 2.5.1 erratum | 2027-01-01 | **ERRATUM: sources and citations. No rule change, no number change, no version bump; every 2.x record remains valid.** Sources were checked again on 2026-12-31 and 2027-01-01. TABLE 3: the heading said 2023, but the rows come from different years; each row now names the source and data year it matches, or says it is not confirmed. TABLE 1: the 400 W default is the A100 SXM rating, not the A100 PCIe (300 W); the TPU v4 figure is Google's measured mean, not a TDP; Google publishes no power figure for TPU v5e. SECTION 2.2: 0.35 J per TFLOP matches the H100 SXM's best case, so it is a lower bound, not a typical value. TABLE 2: no benchmark was ever named, so the rows are labeled class estimates. SECTION 2.5.1: the 21 kg value was not found in McPherson et al. (2016), the source it cited; it now cites the two public bodies that publish a figure beside it, and the 10 to 40 kg range is withdrawn as a cited range because the only source found for it is a tree-planting company, which that section rules out. SECTION 2.4: Google's 0.03 g is market-based; the two published prompt figures already include data center overhead, so the 1.2 PUE on `claude` counts it twice; OpenAI's December 2026 report is noted beside the 2025 blog figure. SECTION 7: the EU AI Act's energy item is Annex XI, not Article 13; the Hugging Face field mapping and the GHG Protocol scopes are corrected. SECTION 1.1: section 2.4 is energy-first, not carbon-first. The license line names Random Knights, LLC. |
| 2.5.1   | 2026-11-19 | **PATCH (correction). No number changes; 2.0.0 through 2.5.0 records remain valid.** Owner decision 2026-11-05: the label for the default grid water figure is "US avg", not "US average". WHAT CHANGED: `gridBasisDefaultLabel` and the grid water note in `aieds-factors.json`, section 2.6.5, W10 and V7 now say "US avg". INPUT: a requested region of "US avg" is read as the US average, the same as "US average", "US" or no region, so it does not set `requestedRegion`. WHAT DID NOT CHANGE: every coefficient, Table 5, the water defaults and range, the schema shape and every other rule. The 2.5.0 row below keeps the label 2.5.0 shipped with. |
| 2.5.0   | 2026-10-18 | **MINOR (additive). No existing number changes; 2.0.0 through 2.4.0 records remain valid.** WORKING LABEL: the owner assigns the final number at publish. WHAT CHANGED: new section 2.6, WATER, and Table 5. A disclosure MAY carry a modeled water figure: `waterL = energyKWh x (siteWUE + gridWaterIntensity)`, consumption basis, inference only, always a low to high range, confidence `low` by rule. Defaults 0.36 L/kWh on site plus 4.52 L/kWh at the power plant (4.88 L/kWh; range 1.77 to 11.3), from LBNL-2001637 (Shehabi et al. 2024), the US average, labeled "US average" wherever it stands in for a region. NEW COPY: the third required sentence, "Water is a modeled estimate.", beside the two existing ones, plus a banned-word list for water copy and conformance rules W1 to W11. NEW COMPARISON: the teaspoon (5 mL), an educational comparison. SCHEMA: new optional top-level `water` block; records without it stay valid. WHAT DID NOT CHANGE: every coefficient, both grid intensities, Tables 1 to 4b, the equivalency constants, the provenance and confidence ladders, and the response-surface path. OUT OF SCOPE: training water, embodied water, scarcity weighting, market-based water. |
| 2.4.0   | 2026-09-24 | **MINOR (additive). No existing number changes; 2.0.0 through 2.3.0 records remain valid.** WHAT CHANGED: new section 2.5.1, THE MATURE REFERENCE TREE, which defines the reference object behind Tree-Time, publishes its literature range, names its primary citation, and states the bias in its choice. THE NUMBER: `matureReferenceTreeCo2eGramsPerYear` stays at 21 000. Every coefficient, both grid intensities, Tables 2, 4 and 4b and every other constant are byte-identical to 2.3.0. WHY IT WAS NEEDED: the MRT drives the standard's most public figure and was its least defensible entry. It carried no `citation` field at all, although `citation` is a convention used nine times elsewhere in `aieds-factors.json`; it published a bare scalar for a quantity that varies about 4x; its conservative bias was real but unwritten, so a deliberate choice read as an arbitrary one; and "Mature Reference Tree" was never defined, so it could not be reconciled with any primary source, including one that agrees with it. WHAT 2.5.1 SETTLES: the reference object is one mature tree in steady-state growth, NOT mortality-discounted and NOT averaged over juvenile years; the published range is 10 to 40 kg CO2/year with a central tendency near 25, published to show the pin's width, NOT to let an implementation choose within it; 21 is below that center on purpose, because a lower denominator yields more tree-minutes and overstating disclosed impact is the correct direction, the same bias section 2.1 states for TDP; the units are consistent because CO2 has a GWP of exactly 1. NON-COMPARABILITY: the EPA calculator's 0.060 metric tons CO2 per urban tree PLANTED per year is about 3x the MRT and is a different object (10-year horizon, 59 percent survival discount, 11/89 coniferous/deciduous weighting). The two MUST NOT be substituted, and Tree-Time MUST NOT be presented as a number of trees to plant, which would be the offset claim section 1.1 forbids. CITATION: McPherson, van Doorn and Peper (2016), PSW-GTR-253, USDA Forest Service, as surfaced by the EPA Greenhouse Gas Equivalencies Calculator. Commercial tree-planting and offset vendors publish figures in the same range and are explicitly ruled out as sources: a seller's estimate of what its product absorbs is not an independent measurement. WHAT DID NOT CHANGE: the provenance ladder (the MRT stays `class-estimated`; a citation does not promote a class representative), the confidence ladder, the response-surface path, the schema, every measured device table, and the other four equivalency constants. |
| 2.3.0 erratum | 2026-09-22 | **ERRATUM. No rule change, no number change, no version bump; 2.3.0 records remain valid.** Section 6 item 4 said the schema (`aieds.schema.json`) is MIT-licensed. That was wrong: the schema is licensed Apache 2.0 under `LICENSE`, as the path list at the end of `LICENSE` and the `NOTICE` file state. Item 4 now says Apache 2.0, and names the coefficient tables with the methodology text as CC BY 4.0, which is what `LICENSE-DOCS` already said. |
| 2.3.0   | 2026-09-19 | **MINOR (additive). No existing number changes; 2.0.0, 2.1.0 and 2.2.0 records remain valid.** WHAT CHANGED: new section 2.3.2 and Table 4b, MEASURED PREFILL COEFFICIENTS BY PROMPT-LENGTH BAND, publishing what 2.2.0 left UNRESOLVED. Owner decision on RK-16 (2026-09-18): publish prefill stratified by prompt length rather than rent an H100 hour or wait for a shape that fits the convex curve. THE SHAPE: three bands (short, under 256 prompt tokens; medium, 256 to under 2048; long, 2048 and over), boundaries inclusive on the lower end, chosen from the sample's own three prompt-length tiers. Each band publishes the RUN COUNT and the MEDIAN and INTERQUARTILE RANGE of Wh per million tokens observed in it, not a fitted line: no shape is assumed, so no shape can be mis-specified. THE NUMBER: no published figure moves. Table 2, Table 4's two decode rows, both grid intensities and every constant are byte-identical to 2.2.0; the two prefill rows that were on the "Table 4 unresolved" list are REMOVED from that list (both models now have band figures) and that list is empty as of this version. THE SCOPE FENCE IS UNCHANGED: a band figure describes only the named hardware, runtime, model and quantization; it MUST NOT be applied to hosted inference, which remains `class-estimated` with `low` confidence. WHAT DID NOT CHANGE: the provenance ladder, the confidence ladder, the response-surface path, the schema, decode's published two-term coefficients, the Mature Reference Tree, the two grid values. The reference library (`lib/`) gains a band-selection function reading these bands by prompt token count; it is additive and does not touch the response-surface disclosure path. EVIDENCE AND REPRODUCE: same raw samples as 2.2.0, no new measurement; the measurement harness now also emits `prefillBands` per session (see section 2.3.2), and `node harness/emit-factor-entry.mjs table` emits Table 4b's rows from the same committed bytes. |
| 2.2.0   | 2026-09-15 | **MINOR (additive). No existing number changes; 2.0.0 and 2.1.0 records remain valid.** WHAT CHANGED: new section 2.3.1 and Table 4, MEASURED DEVICE COEFFICIENTS, fitted as a TWO-TERM model `energyWh = a + b * tokens` per phase and per device by ordinary least squares over 36 varied runs, with 95 percent intervals on both terms and the residual diagnostics that say whether the line fits. `a` is a per-request FIXED cost and `b` the marginal per-token cost. THE NUMBER: no published figure moves. Table 2's class estimates, every hosted coefficient, both grid intensities and every constant are byte-identical to 2.1.0; this version only ADDS a table that was not there. WHY IT IS TWO TERMS: a single Wh-per-million-tokens figure divides a fixed per-request cost by a varying token count, which is not a constant. Measured on the first device, the pooled figure came out with an interquartile range wider than its own median, and the fit shows why. A per-request fixed cost is a NEW disclosure shape that sections 2.1 to 2.4 cannot express. WHAT DID NOT CHANGE: the provenance ladder, the confidence ladder, the response-surface path, the schema, the Mature Reference Tree, the two grid values, and every hosted profile. Hosted calls have no measured intercept and stay `class-estimated` with `low` confidence. WHAT IS NOW UNRESOLVED: PREFILL on both measured models. A quadratic term in tokens is significant there (p below 1e-13), so energy is convex in token count rather than affine, the fitted intercept is a curvature artifact rather than a fixed cost, and the fitted line predicts negative energy inside the observed range. UNRESOLVED, not NOT-APPLICABLE: prefill applies and its energy was measured; the two-term shape cannot carry it. DECODE is published, and its intercept is NOT distinguishable from zero on either model, which is the result the two-term model predicts and is evidence the shape is right where it is used. EVIDENCE AND REPRODUCE: method document, harness, and every raw power sample are published under `spec/measurements/`; `node harness/summarise.mjs` recomputes every figure in Table 4 from the committed raw data. |
| 2.1.0   | 2026-09-12 | **MINOR (clarifying). No number changes; 2.0.0 records remain valid.** Section 5.1 becomes the PROVENANCE ladder: `measured`, `vendor-published`, `class-estimated`, `synthetic`, `unknown`, strongest first, matching what the schema's `provenance` text already describes. `synthetic` is new and means the producer KNOWS it generated the input; `unknown` means the source cannot be characterised at all, and recording a generated input as `unknown` understates it (owner ruling, 2026-09-11). The 2.0.0 rungs `estimated`, `modeled`, `provider-derived`, `verified` are retired to a legacy-terms note with a reading mapping. `confidence` is stated to be the producer's overall confidence in the energy figure, defaulting to `low` for any token-proxy method. New section 2.4.1, cached prefill: cache-creation and cache-read tokens are counted as input, the breakdown is published alongside the total when the provider reports it, and charging cache reads at the full input coefficient is named as a conservative bias rather than a measurement. No new coefficient. The schema is NOT edited in this version: its `provenance` enum is closed at four rungs and `compute` has no field for the token breakdown, so both are written up as a 2.2.0 schema proposal and a machine-validated record cannot carry `synthetic` until then. |
| 2.0.0   | 2026-07-12 | **MAJOR (breaking).** ENERGY-FIRST response surface (section 2.4 v2): energy-first derivation replaces the flat 0.30 gCO2e/1k-token constant and the carbon-first inversion. The SAME input now yields DIFFERENT output (a typical exchange moves 0.375 g -> 0.103 g), so under semver this is a breaking change, NOT the minor 1.2.0 it was briefly cut as (see tagging note). Per-model Wh/1k-token coefficients with confidence tiers + citations; carbon derived from energy; impact-model version stamp (`v2`) on disclosures and usage rows; aggregates must not blend versions; Mature Reference Tree unified at 21 kg CO2e/yr. |
| 1.1.0   | 2026-07-11 | Metric hierarchy (section 1.1). Carbon-first response-surface path (section 2.4) with pinned app-surface grid intensity (429). Level-3 human equivalencies incl. Tree-Time (section 2.5). Response-surface confidence ladder mapping (section 5.1). Reference library (`/lib`). Additive only. |
| 1.0.0   | 2026-06-29 | Initial ratification. GPU-seconds, FLOP, and token compute paths. Hardware TDP table (11 accelerators). Grid intensity table (14 regions). Three confidence levels. |

> **Tagging note (2026-07-12):** the repo carried no git tags until 2026-07-12.
> On that date, annotated tags `v1.0.0` (commit `7f548c1`) and `v1.1.0` (commit
> `a09812a`) were cut RETROACTIVELY so each ratified version has an artifact;
> their releases state plainly that they are backfills, not tags that existed at
> the time. The 1.1.0 date above was corrected from a previously-claimed
> 2026-07-09 to 2026-07-11, the actual commit date (no commit corroborated
> 2026-07-09). The current ratification was briefly cut as `v1.2.0` (a MINOR
> bump) on 2026-07-12 and RETRACTED the same day, because the change is breaking
> and a minor version misstates compatibility; it was re-published as `v2.0.0`.
> `v1.0.0` and `v1.1.0` remain tagged (deleting them would recreate a changelog
> that claims versions with no artifacts) but are SUPERSEDED and must not be
> implemented.
>
> **Tag series (2026-10-15):** the tags above are the AiEDs series and keep the
> bare `v<semver>` form. E+ is a separate standard in this repository whose
> version numbers collide with it, so it is tagged `eplus-v<semver>`,
> annotated, one per ratified version, with any tag cut after the fact stated
> as a backfill in its release notes. `v2.3.1` marks a
> naming commit, not a methodology release, and stays where it is. The scheme
> and the rules for backfills are in CONTRIBUTING.md under "Release tags and
> GitHub Releases".

## 1. Scope and Non-Overlap

AiEDs measures **AI-system energy and CO2e** at the subject level (a model, agent, or app). It is NOT the planetary Earth Health Score produced by `rand0m.ai/earthHealthScoreRefresh`. The two systems are independent:

| Dimension | AiEDs | Earth Health Score |
|-----------|-------|--------------------|
| Object | One AI subject | Planetary health |
| Unit | kWh / gCO2e | 0 to 100 index |
| Scope | device / usage / inference / training | Global + regional biosphere |
| Update | Per-session or batch | Daily (06:10 UTC) |

AiEDs scope definitions:

- **device** - energy consumed by the client device (CPU, GPU, display) running an AI app.
- **usage** - device + server-side inference combined (full user-facing footprint).
- **inference** - server-side inference only (no client energy).
- **training** - a model training run. Factor tables are inference-optimized; apply training-specific measured values where available.

### 1.1 Metric Hierarchy

Every AiEDs disclosure is read top-down through three levels. Lower levels are
derived from (never a substitute for) the level above:

| Level | Class | Metrics | Nature |
|-------|-------|---------|--------|
| 1 | **Modeled scientific estimates** | `energyKWh`/`energyWh`, `gCO2e`, `water` (2.6, optional) | The disclosure's substance. Modeled via sections 2 to 3; section 2.4 covers hosted responses, energy first. |
| 2 | **Operational metrics** | tokens in/out, cost, latency | Facts of the run, passed through untransformed. |
| 3 | **Human equivalencies** | Tree-Time, phone charges, LED-bulb hours, laptop minutes, driving meters | Educational comparisons ONLY (section 2.5). Never compliance figures, never offset/restoration claims. |

Required copy on every rendered disclosure: *"Energy and carbon are modeled
estimates."* and *"Tree-Time and equivalents are educational comparisons."*
A rendered disclosure that shows water also carries *"Water is a modeled
estimate."* (section 2.6.8).

---

## 2. Compute -> Energy

### 2.1 GPU-Seconds Path (preferred)

```
energyKWh = gpuSeconds x powerW / 3_600_000
```

`powerW` is the accelerator TDP from **Table 1** (section 4). TDP is an upper bound; actual draw at sustained inference is typically 60 to 95% of TDP (a working assumption; no source is cited for it). Using TDP yields a conservative (slightly high) estimate, which is the correct bias for environmental disclosure. The two TPU rows are not TDP figures; see the note under Table 1.

**Confidence:** `med` when hardware is in Table 1; `low` when hardware is unknown (default 400 W applied).

### 2.2 FLOP Path

```
joules   = (flops / 1 x 10^12) x J_per_TFLOP
energyKWh = joules / 3_600_000
```

`J_per_TFLOP = 0.35` is a best case, not a typical value. It matches the NVIDIA H100 SXM at its full 700 W divided by its peak FP16 rate of 1,979 TFLOPS, which NVIDIA states with sparsity. Without sparsity the same chip needs about 0.71 J per TFLOP at peak, and an A100 SXM (400 W, 312 TFLOPS) about 1.28. Real workloads run below peak, so this path reads LOW, unlike section 2.1. Prefer section 2.1 when GPU-seconds are known. **Confidence: `low`.**

### 2.3 Token Proxy Path (fallback)

```
energyKWh = (tokens / 1_000_000) x Wh_per_million / 1_000
```

`Wh_per_million` by model scale from **Table 2** (section 4). This path is order-of-magnitude only; hardware utilization, batch size, and serving efficiency dominate actual consumption. **Confidence: `low`.**

### 2.3.1 Measured Device Coefficients, two-term (2.2.0)

A MEASURED DEVICE COEFFICIENT is obtained by sampling the accelerator's own
power telemetry while a named model runs on a named machine, subtracting a
measured idle baseline, and FITTING the result rather than averaging it:

```
energyWh = a + b x tokens
```

`a` is a PER-REQUEST FIXED COST, in Wh per request. `b` is the MARGINAL
per-token cost, in Wh per token; Table 4 states it per million tokens so it can
be read against Table 2. Prefill and decode are fitted separately and carry
their own `a` and `b`.

**Why two terms and not one.** Every other path in this document expresses
energy as a rate times a count. That shape cannot represent a cost a request
pays once. Dividing a fixed cost by a varying token count does not give a
constant, it gives a number that falls as requests get longer, and the first
device measured under this section produced exactly that: a single
Wh-per-million-tokens figure whose interquartile range was wider than its own
median. The spread was not noise. It was a missing term.

**A per-request fixed cost is a NEW disclosure shape.** No AiEDs record before
2.2.0 could carry one. A producer using this path publishes both terms and both
intervals, and MUST NOT collapse them into a single per-token figure, because
collapsing them is what the pooled figure already showed to be meaningless.

**THE SCOPE FENCE, and it is normative.** A measured device coefficient
describes only the hardware, runtime, model and quantization it names. It MUST
NOT be applied to any other system, and in particular MUST NOT be applied to
hosted inference. A real measurement of one machine, presented as the energy of
a different machine, is a worse disclosure than an honest class estimate: it
carries the authority of a measurement and none of the applicability. Hosted API
calls expose neither GPU-seconds nor watts to the caller, have NO measured
intercept, and remain `class-estimated` with `low` confidence. No better
arithmetic changes that, and a measured `a` from Table 4 is never carried onto a
hosted profile.

**Fitting is not optional, and neither is checking the fit.** A two-term entry
is publishable only when all of these are stated, and
`spec/test/measured-devices.test.mjs` refuses an entry that omits any:

1. The estimator (ordinary least squares) and the design: at least 30 runs
   spanning at least three token counts.
2. Both terms with 95 percent intervals, by a stated method. Table 4's intervals
   are t-based on `n - 2` degrees of freedom; a seeded percentile bootstrap over
   pairs is published beside them as a distribution-free cross-check, and the
   two agreeing is part of the evidence.
3. `r2` and the residual standard error.
4. A CURVATURE TEST. The fit is refitted with a quadratic term in tokens. If
   that term is significant, the affine model is MIS-SPECIFIED and the entry is
   NOT published: a straight line through a curve has whatever intercept it
   needs at zero tokens to compensate, which is not a fixed cost and can be
   negative.
5. Whether `a` is distinguishable from zero. An interval straddling zero is a
   real and useful result, not a failure: it says that phase has no measurable
   fixed cost.

**Choosing between Table 2 and Table 4.** They answer different questions:

| You know | Use | Confidence |
|----------|-----|-----------|
| The exact machine, runtime, model and quantization, and Table 4 has that row | Table 4 | `high` |
| The machine class only, or the workload ran somewhere you cannot name | Table 2 | `low` |
| A machine Table 4 does not list, even a similar one | Table 2 | `low` |

The third row is the one that matters. A coefficient measured on a laptop part
does not become a coefficient for the desktop part of the same name, a different
driver, a different quantization of the same model, or a different serving
runtime. Each changes the number, and the way to find out by how much is to
measure it.

**Measurement scope is not a footnote.** A tool that reports one component's
power measures that component. Table 4's first entries were taken with
`nvidia-smi`, which reports the discrete GPU's BOARD power, so host CPU, system
memory and any integrated GPU are NOT included. Such a figure is disclosed as
"dGPU board power during inference" and never as system power. A tool reporting
package power rather than board power is a different measurement again and must
be labeled as such.

**Cached prefill (section 2.4.1) and the two-term shape.** Where a prefill entry
is published as a two-term coefficient, the two terms make a cached prefill
checkable: a cache read should show a near-zero contribution from `b` while
still paying `a`. NOTE that no device has yielded a two-term prefill fit that
passes the curvature test as of 2.3.0 (both measured models are published BY
BAND instead; see section 2.3.2), so this remains a property of the shape and
not yet an observation. A band figure has no `a`/`b` split and does not make
cached prefill checkable; that becomes available when a device yields a
two-term prefill fit that passes the curvature test.

### 2.3.2 Prefill by Prompt-Length Band (2.3.0)

Section 2.3.1's two-term fit is MIS-SPECIFIED for prefill on both measured
models (Table 4b below; formerly Table 4's unresolved list under 2.2.0): a
quadratic term in tokens is significant, so per-token prefill energy is not
constant across prompt lengths. THE MECHANISM: board power ramps from idle
toward the device's ceiling over roughly a second at the start of a request.
A SHORT prefill finishes before the ramp does and averages a low power; a LONG
prefill spends most of its window at the ceiling and averages a much higher
one. A single blended coefficient states neither figure correctly, which is
exactly the defect the RK-16 harness found: the pooled interquartile range
came out wider than its own median.

2.3.0 resolves this without fitting a curve. The measured runs are grouped
into three PROMPT-LENGTH BANDS, and each band's own energy-per-token figures
are reported as a DISTRIBUTION (run count, median and interquartile range),
not a fitted line. No shape is assumed, so no shape can be mis-specified, and
nothing is modeled or extrapolated between bands: each band's number describes
only the requests actually measured in it.

**Band boundaries**, chosen from the sample's own prompt-length distribution
(three tiers around 250, 1500 and 4350 tokens; see
`spec/measurements/2026-09-14-rtx-3060-laptop/README.md`), not fitted, and
INCLUSIVE ON THE LOWER END:

| Band | Prompt tokens |
|------|----------------|
| short | under 256 |
| medium | 256 to under 2048 |
| long | 2048 and over |

**Band selection.** A consumer selects a row by counting the prompt's own
input tokens and finding the band whose range contains that count. A prompt of
exactly 256 tokens is medium, not short; a prompt of exactly 2048 tokens is
long, not medium.

**THE SCOPE FENCE, restated (it does not change with the shape).** A band
figure describes only the named hardware, runtime, model and quantization,
measured at the prompt lengths observed in that band. It MUST NOT be applied
to any other system, and in particular MUST NOT be applied to hosted
inference. Hosted calls remain `class-estimated` with `low` confidence; no
band figure is carried onto a hosted profile, and the same test that enforces
this for Table 4's two-term entries
(`spec/test/measured-devices.test.mjs`) enforces it for the bands.

**What is published per band:** the run count, the median and interquartile
range of Wh per million tokens observed in the band, and the minimum and
maximum. The 12 runs per band here are the full set collected at that prompt
length, not a subsample chosen to look clean; `promptTokensObservedMin` and
`promptTokensObservedMax` in the published data name exactly what was
measured.

Table 4b, section 4, carries the published bands. `node harness/summarise.mjs`
recomputes them from the same committed raw samples Table 4 and its formerly
unresolved prefill rows were built from.

### 2.4 Response-Surface Path (v2: ENERGY-FIRST)

> **1.2.0:** the 1.1.0 carbon-first inversion is RETIRED for cloud
> responses. Carbon, energy, and tree-time were one multiply printed in three
> units; v2 makes energy the primary quantity and derives carbon from it.

Cloud chat/agent responses carry token counts. Energy comes from a per-model
coefficient table (output tokens cost 4x input per token: decode is
sequential, prefill is parallel; the 4x is a project assumption, and no
provider has published the energy ratio):

```
energyWh  = inTok/1000 x whPer1kIn[model] + outTok/1000 x whPer1kOut[model]
energyWh x= pue[provider]      (1.0 when the vendor basis figure is all-in)
carbonG   = energyWh/1000 x 429
```

Every coefficient carries a CONFIDENCE TIER and a CITATION (the honesty
contract - a number without provenance does not belong in the table):

| tier | meaning |
| --- | --- |
| measured | we benchmarked it |
| vendor-published | provider published a figure (cited; split assumptions noted) |
| class-estimated | inferred from model class; no provider figure exists |
| unknown | nothing sourceable; class fallback, labeled unknown |

Reference coefficients (mirrors `rk_ai ai_impact.dart`, citations there):
gemini 0.12/0.48 Wh per 1k in/out, PUE 1.0, vendor-published (Google Aug
2025, arXiv:2508.15734: 0.24 Wh median prompt, overhead included); gpt/o* 0.17/0.68, PUE 1.0,
vendor-published (OpenAI blog Jun 2025: ~0.34 Wh avg query, blog-grade);
claude 0.145/0.58, PUE 1.2, class-estimated (no Anthropic figure as of
2027-01); grok + unmatched: the class fallback, labeled unknown.

Three notes on these figures (2027-01-01 erratum; no coefficient moves):

- **OpenAI published a measured study on 2026-12-09** (*Inference Water and
  Energy Use*, <https://cdn.openai.com/pdf/inference-energy-and-water-use.pdf>):
  for July 2026 ChatGPT and Codex queries, a median of 0.33 Wh and a mean of
  2.9 Wh, data center overhead and idle machines included. The gpt row still
  rests on the 2025 blog figure of 0.34 Wh. That sits beside the new median and
  far below the new mean, so read the row as a typical short query and not as
  an average over all use.
- **The 1.2 PUE on `claude` and the fallback counts overhead twice.** Both
  published prompt figures already include data center overhead. The result
  reads up to 20 percent high, which is the conservative direction.
- **Google's 0.03 g of carbon is market-based**, after the clean power Google
  buys. AiEDs applies a location-style grid figure of 429 to the same 0.24 Wh
  and reports about 0.10 g.

Disclosures and usage rows are stamped `aiedsImpactModelVersion` (currently
`v2`); aggregates MUST NOT blend rows across impact-model versions.

DEVICE scope (local inference) already measured energy forward
(modeled watts x elapsed) and is unchanged.

Legacy (1.1.0) carbon-first inversion, kept ONLY for reading v1-era rows:

```
energyWh = carbon_g_co2e / 429 x 1000
```

`429 gCO2e/kWh` is the **pinned app-surface modeled global grid intensity**.
It is deliberately its own constant, distinct from Table 3's `global_average`
(436): the shipped rand0m.ai app disclosed with 429 from AiEDs v1 day one, and
the standard follows the shipped number rather than silently diverging from
every disclosure already rendered. Changing either constant is a methodology
change (owner-ratified; section 6). The reference implementation of this path is
[`/lib`](../lib/) - it byte-mirrors the app's `aieds_disclosure.dart`.

Negative or missing carbon clamps to zero. **Confidence:** `low`; this path is a
token proxy (section 5). **Provenance:** the rung the coefficient carries, from
the section 5.1 ladder. The tier column in the table above IS that ladder; 2.1.0
renamed it from "confidence tier" to `provenance`, because it grades the
coefficient and not the energy figure.

### 2.4.1 Cached prefill (2.1.0)

Providers that cache a prompt prefix report the input in parts: plain input
tokens, cache-creation tokens, and cache-read tokens. All three are INPUT, and
all three are counted at `whPer1kIn`:

```
inTok = plainIn + cacheCreationIn + cacheReadIn
```

Publish the breakdown alongside the total whenever the provider reports it. A
reader who can see that most of an exchange was a cache read can judge the
figure; a reader given only a total cannot. The total is unchanged by publishing
the breakdown, so this costs nothing in comparability.

Charging cache reads at the full input coefficient is a CONSERVATIVE BIAS, not a
measurement. A cache read almost certainly draws less energy than recomputing
the prefill it replaces. No provider publishes the ratio, so AiEDs does not
invent one, and no new coefficient is introduced in 2.1.0. A figure that is
knowingly high in a stated direction is honest; a figure discounted by a guessed
ratio is not. When a provider publishes a cache-read energy figure it becomes a
coefficient with a citation, through the section 6 governance route.

**Schema constraint (2.1.0).** `compute` in the published schema carries
`tokens`, `gpuSeconds`, `flops` and `hardware`, with `additionalProperties`
false, so there is no field for the breakdown. A schema-conformant record
therefore carries the TOTAL in `compute.tokens`, unchanged, and publishes the
breakdown beside the record until a schema revision adds fields for it. That
revision had not been made as of methodology 2.2.0; see the note in section 5.1.

### 2.5 Human Equivalencies (Level 3)

Educational comparisons derived from the Level-1 metrics. Formulas and pinned
constants (all illustrative, modeled):

| Equivalency | Formula | Constant |
|-------------|---------|----------|
| **Tree-Time** (minutes) | `carbon_g / 21 000 x 525 600` | 1 Mature Reference Tree (MRT) sequesters 21 kg CO2e/year (v2 unified; v1 used 22 kg). Defined in 2.5.1 |
| Phone charges | `energyWh / 12` | 12 Wh per full charge |
| LED-bulb hours | `energyWh / 10` | 10 W bulb |
| Laptop minutes | `energyWh / 50 x 60` | 50 W laptop |
| Driving meters | `carbon_g / 170 x 1000` | 170 gCO2e/km average car |

Tree-Time is AiEDs's signature equivalency: how long one mature reference tree
takes to sequester the disclosed carbon. Equivalencies MUST be labeled
educational and MUST NOT be presented as offsets, credits, or restoration.

### 2.5.1 The Mature Reference Tree (2.4.0)

The MRT is the denominator of AiEDs's most visible number, so this section
says what it is, where it comes from, and why it is the value it is. Before
2.4.0 the constant carried the words "common forestry heuristic" and nothing
else.

**Reference object.** One MRT is a single **mature**, healthy, temperate
broadleaf or coniferous tree in **steady-state growth**, sequestering on its
own account. It is NOT discounted for mortality, NOT averaged over juvenile
years, and NOT a planting-program unit.

**What it is not.** It is a chosen comparison unit, not a finding from one
study. No study is cited as giving exactly 21 kg.

**Value.** 21 kg CO2e/year, equal to 21 kg CO2: carbon dioxide has a global
warming potential of exactly 1, so the numerator (true CO2e, derived from a
grid intensity that includes CH4 and N2O) and this denominator (CO2 only, the
sole gas a tree fixes) are in the same unit. There is no unit conversion here
and there must not be one.

**Range.** What a single tree takes up varies widely with species, age, soil,
light and climate. 2.4.0 gave 10 to 40 kg CO2/year with a center near 25 and
called it the literature range. That is withdrawn as a cited range: the only
source found for it is a tree-planting company's page, which this section rules
out below. The numbers stay in `aieds-factors.json`, labeled unsourced, until a
sourced range replaces them. AiEDs pins one scalar because Tree-Time is a
**comparison unit**: if the MRT moved, every historical disclosure's Tree-Time
would silently change meaning. **Implementations MUST use 21 000.**

**Why 21.** Tree-Time is `carbon_g / MRT x 525 600`, so a LOWER denominator
yields MORE tree-minutes and every disclosure reads worse. 21 sits just below
the two public figures cited below, deliberately. This is the same conservative bias
section 2.1 states for using TDP as an upper bound: where a modeled figure
must be chosen, AiEDs chooses the one that overstates the disclosed impact,
because understating it is the failure mode that matters.

**Provenance.** `class-estimated`. The figure is a class representative, not a
measurement of any particular tree, and it cannot be promoted above that rung
by citation alone.

**NOT comparable to per-tree-planted figures.** The EPA Greenhouse Gas
Equivalencies Calculator publishes 0.060 metric tons CO2 per urban tree planted
per year, roughly 3x the MRT. That figure is a different object: a
medium-growth urban tree on a 10-year horizon, weighted 11 percent coniferous
and 89 percent deciduous, and discounted by a 59 percent ten-year survival
probability. It answers "what does planting one tree buy", where the MRT
answers "what does one mature tree absorb". An implementation MUST NOT
substitute one for the other, and a disclosure MUST NOT present Tree-Time as a
number of trees to plant. That would be an offset claim, which section 1.1
forbids.

**Citation.** Two public bodies publish a figure just above 21 kg for a mature
tree. Both are general-public statements, and neither shows a method:

- European Commission, 3 Billion Trees: a mature tree can absorb "over 22 kg of
  CO2 per year on average".
  <https://environment.ec.europa.eu/news/mapmytree-new-data-tool-count-planted-trees-europe-2021-12-09_en>
- U.S. Department of Agriculture (2015), *The Power of One Tree - The Very Air
  We Breathe*: "more than 48 pounds" a year, which is 21.8 kg, credited there
  to the Arbor Day Foundation. <https://www.usda.gov/node/18791>

2.4.0 cited McPherson, van Doorn and Peper (2016), *Urban tree database and
allometric equations*, PSW-GTR-253. That was wrong: it is the source behind
EPA's per-tree-planted figure above, and 21 kg was not found in it.
<https://www.epa.gov/energy/greenhouse-gases-equivalencies-calculator-calculations-and-references>

Commercial tree-planting and carbon-offset vendors publish figures in this
range and MUST NOT be cited as the source: a seller's estimate of what its
product absorbs is not an independent measurement, and section 5.1's
provenance ladder is about the strength of a source, not the convenience of
finding one.

### 2.6 Water (2.5.0)

#### 2.6.1 What this section is

A disclosure MAY carry a modeled water figure. The figure is a Level 1 modeled
estimate, next to energy and carbon. It covers inference only, like energy and
carbon today. It is optional: a record without it makes no water claim, and
every 2.0.0 to 2.4.0 record remains valid.

The figure is the water that is consumed, not the water that is withdrawn.
Consumed water is water that evaporates or leaves the local source and does not
return to it. Consumption is the headline.

#### 2.6.2 The formula

```
siteL = energyKWh x siteWUE
gridL = energyKWh x gridWaterIntensity
waterL = siteL + gridL
```

- `energyKWh` is the energy already disclosed by sections 2.1 to 2.4. Do not
  compute it twice, and do not change it for water.
- `siteWUE` is water consumed on site for cooling and humidity, in liters per
  kWh. Default: 0.36 L/kWh (Table 5).
- `gridWaterIntensity` is water consumed to make one kWh of grid electricity,
  in liters per kWh, on a consumption basis. Default: 4.52 L/kWh (Table 5).
- `waterL` is liters. A producer MAY also show milliliters.

`siteL` and `gridL` MUST be kept apart in the record. The total MUST equal
their sum. The default total is 4.88 L/kWh.

Operators report WUE per kWh of IT load. For paths whose energy is already
scaled by PUE (section 2.4, for example claude at 1.2), applying WUE to the
disclosed energy slightly overstates site water, by at most the PUE. That is
the conservative direction, and it is stated here so it is not mistaken for an
error.

#### 2.6.3 Range

A disclosure with a water figure MUST carry a low and a high figure. Use the
low and high values in Table 5: 1.77 L/kWh (0.27 + 1.5) and 11.3 L/kWh
(1.8 + 9.5). A producer MUST NOT show the central figure without the range in
the record. A rendered view MAY lead with the central figure if the range is
shown beside it or one step away.

#### 2.6.4 Confidence

Water confidence is `low`. This is a rule, like the token proxy.

A producer MUST NOT raise it above `low` on a plausible estimate. It MAY say
`med` only when two things are true. The site water was metered at the facility
that ran the work. The grid figure is for that facility's own region and
period. `high` is not defined for water in this version.

#### 2.6.5 Region

A producer SHOULD use a regional grid figure when Table 5 has one for the region
that served the work. Table 5 has none in this version. When there is none, the
producer MUST use the default, which is a US average, and MUST record that
(`gridBasis` is `default`). A rendered view MUST label that figure "US avg".
A producer MUST NOT apply a figure from one region to work served in another
and call it regional.

#### 2.6.6 Location-based only

The grid term is location-based. It describes the grid that served the work. A
contract to buy power, or a certificate, does not change the water that was
physically consumed. This version defines no market-based water figure.

#### 2.6.7 Water comparison (Level 3)

A disclosure MAY show a water comparison. It is an educational comparison. It
is not a claim of impact, credit or benefit.

```
teaspoons = waterL x 1000 / 5
```

A teaspoon is 5 mL. Above 250 teaspoons (1.25 L), a producer SHOULD show liters.

#### 2.6.8 Required copy

Every rendered disclosure that shows water MUST carry all three sentences:

- "Energy and carbon are modeled estimates."
- "Tree-Time and equivalents are educational comparisons."
- "Water is a modeled estimate."

The rendered view SHOULD also say what water covers. Suggested: "Water covers
cooling at the data center and the power plants that supply it."

#### 2.6.9 Words that MUST NOT appear

A rendered view MUST NOT use any word in this list about water:

```
offset credit neutral positive saved restored replenished
```

This list is the only place in the water copy where the word "offset" may
appear, because it is the rule that bans it. A comparison MUST NOT be shown as a
number of anything to give back.

#### 2.6.10 What this section does not cover

- Training water. Inference only.
- Water used to build chips and servers.
- Water scarcity at a place. A liter in a wet region and a liter in a dry
  region count the same here. A rendered view says so where the figure is shown
  or one step away.
- Withdrawal. Withdrawn water is not the headline.
- Any claim of credit, impact or benefit.

Failure modes to design against: a bare number with no range; "in your area"
wording the US average cannot support; adding or netting water against carbon
(both are views of one kWh); scope creep into training or chip making; reading
a liter as a measure of scarcity; and setting a disclosure beside a company
pledge, which covers a whole company and not one request.

#### 2.6.11 Table 5 - Water coefficients

| Term | Low | Default | High | Basis | Source |
|------|-----|---------|------|-------|--------|
| siteWUE (L/kWh) | 0.27 | 0.36 | 1.8 | consumption | default LBNL 2024; low Microsoft FY25; high Siddik et al. 2021 |
| gridWaterIntensity (L/kWh) | 1.5 | 4.52 | 9.5 | consumption | default LBNL 2024; low and high Li et al. Table 1 |

Defaults come from one primary source: Shehabi, A., Smith, S.J., Hubbard, A.,
Newkirk, A., Lei, N., Siddik, M.A.B., Holecek, B., Koomey, J., Masanet, E.,
Sartor, D. 2024. 2024 United States Data Center Energy Usage Report. Lawrence
Berkeley National Laboratory, Berkeley, California. LBNL-2001637. Site: "just
over 0.36 L/kWh" (section 4, Figure 4.7, report page 48). Grid: 4.52 L/kWh for
data-center electricity (section 5, report page 57). The US average for 2023.

Cross-checks, not defaults: Google fleet WUE 1.15 L/kWh (Elsworth et al. 2025);
Li et al. 3.1 L/kWh; Siddik et al. about 5.3 L/kWh. The low and high ends of
the range come from Microsoft's FY25 WUE (0.27), the typical water cooling
requirement in Siddik, Shehabi and Marston (2021) (1.8), and the Ireland (1.476)
and Washington (9.501) rows of Table 1 in Li, Yang, Islam and Ren, Making AI
Less Thirsty (1.5 and 9.5). The ends are single sources and places, used as the
ends of the observed spread.

The LBNL report prints no open license. This methodology cites its facts and
does not copy its tables or charts. Citing it does not imply that LBNL or the
U.S. Department of Energy endorses AiEDs.

The full coefficient data, with citation and provenance fields, is the `water`
key of `spec/v2/aieds-factors.json`.

#### 2.6.12 Document contract

The optional block is named `water` and sits at the top level of the record.
Fields: `waterL`, `siteL`, `gridL`, `rangeL` (`low`, `high`), `basis`,
`siteWueLPerKWh`, `gridWaterLPerKWh`, `gridBasis`, `gridRegion`, `confidence`,
`comparison` (`unit`, `value`) and `factorsVersion`. When the block is absent,
the disclosure makes no water claim. When a value cannot be sourced, it is
`null`. It is never zero and never a placeholder. If `energyKWh` is missing there
is no block. `basis` is always `consumption`. `gridBasis` is `default` or
`region`, and `region` requires a `gridRegion` string.

#### 2.6.13 Conformance rules

| Rule | Check |
|------|-------|
| W1 | `water` requires `energyKWh` in the same record |
| W2 | `waterL` equals `siteL + gridL`, within rounding |
| W3 | `confidence` is `low`, or `med` only with metered site water and a regional grid figure |
| W4 | `rangeL` is present when `waterL` is present, and `low <= waterL <= high` |
| W5 | `basis` equals `consumption` |
| W6 | A rendered view with water carries all three required sentences |
| W7 | No word from the banned-word list appears in water copy |
| W8 | `gridBasis` `default` forbids a `gridRegion` claim |
| W9 | No zero or placeholder in place of `null` |
| W10 | A rendered view with `gridBasis` `default` labels the grid term "US avg" |
| W11 | A rendered water line shows the range or a way to reach it, and never a bare central figure |

W1, W2, W4, W5, W8 and W9 are checked by `spec/examples/validate.mjs` and the
schema. W3 and W6 to W11 are rules on producers and rendered views; the
reference plugin tests W6, W7, W10 and W11 on its receipt.

Test vectors, with the 2.5.0 defaults (site 0.36, grid 4.52, low 0.27 + 1.5,
high 1.8 + 9.5). They are arithmetic, not measurements.

| Vector | Input | Expected |
|--------|-------|----------|
| V1 | 0.00024 kWh, defaults | site 0.0000864 L, grid 0.0010848 L, total 0.0011712 L, 0.23424 teaspoons |
| V2 | 1 kWh, defaults | site 0.36 L, grid 4.52 L, total 4.88 L, shown in liters (976 teaspoons is over 250) |
| V3 | no energy | no `water` block |
| V4 | 0.00024 kWh, grid factor unsourced | `gridL`, `waterL` and `rangeL` null |
| V5 | 0.00024 kWh, range | low 0.0004248 L, high 0.002712 L, low <= total <= high |
| V6 | 1 kWh, range | low 1.77 L, high 11.3 L |
| V7 | work with no regional figure | grid term 4.52, `gridBasis` `default`, view labels it "US avg" |

### 2.7 The short receipt (proposed 2026-10-26)

> **PROPOSED, PENDING OWNER RATIFICATION; NO VERSION BUMP UNTIL RATIFIED.**
> Proposed version 2.6.0. Nothing in this section is normative yet. It changes
> no coefficient, no constant, no table, no schema field and no ratified
> record. The reference plugin implements it as a draft so the owner can judge
> it on real output.

**Why.** A coding agent's "response" is a whole turn: often hundreds of model
calls, each one reading the cached context again. Under section 2.4.1 every
cache read is charged at the full input rate. One sample turn of 2,550,000
input tokens (2,320,000 of them cache reads) and 9,500 output tokens on the
`claude` profile comes to about 450 Wh, and 91 percent of its input is cache
reads. Section 2.4.1 names that charge as a conservative bias, not a
measurement. Printed to two to five significant figures beside the label "low
confidence", the figure looked exact and looked wrong.

**Receipt shape.** A short receipt is what a tool prints after each response.
It has, in this order:

1. Three scope lines: this response, this session, and the user's account.
   Each line has energy, carbon, water and Tree-Time. A tool with no session
   (a single chat call) prints the response line only.
2. After a blank line, one or two lines of comparisons, computed from the
   account total only and starting "Your account so far is".
3. After a blank line, the basis in plain words, one short line each, for
   example "A guess, not a measurement. Cached text counted as free." and,
   only when a model has no published figure, "No published figure for
   <model>, so a general guess is used."

A tool may print one header line before the scope lines, reading "AiEDs
energy receipt" with no version, and one row of column names. It may align
the figures in columns.

The short receipt carries no level names, no version stamp, no percentages and
no token counts. The full breakdown (both counts below, the token split, the
coefficients, the water range and the three required sentences) stays
available behind a detail command.

**Counting rule (the floor).** On the short receipt, cache-read tokens count
as free. Plain input tokens, cache-creation tokens and output tokens are
charged at the profile coefficients, with PUE, exactly as in section 2.4:

```
chargedIn = plainIn + cacheCreationIn          (cacheReadIn is not charged)
energyWh  = (chargedIn/1000 x whPer1kIn + outTok/1000 x whPer1kOut) x pue
```

This is an UNDERSTATEMENT FLOOR, and it is labeled as one. Section 2.4.1
charges the same tokens at the full input rate and is a ceiling of the same
kind. The real figure is very likely between the two. No discount coefficient
is introduced: a guessed ratio would be a number without a source. **Future
work, not a blocker (owner decision 2026-11-27):** a sourced cache-read energy
coefficient. No provider published one as of 2026-11-27, so ratification does
not wait for it. When a provider publishes one it enters through section 6 and
replaces the zero here. Until then the detail command prints both counts, and
records, logs and synced receipts keep the section 2.4.1 count unchanged.

On the sample turn above, the floor gives about 47 Wh (230,000 charged input
tokens and 9,500 output tokens), about 20 g CO2e, about 0.2 L of water and
about 8 hours of Tree-Time.

**Rounding.** Every figure on the short receipt has one significant figure and
a tilde, because a low-confidence estimate must not be printed as if it were
exact. Units step up so the number stays small: Wh, kWh, MWh; g, kg, t CO2e;
mL, then L from 100 mL; minutes, hours, days, years. The step is checked again
after rounding, so 960 Wh reads "~1 kWh". Numbers of 1,000 or more carry
thousands separators. Zero prints as "0" with no tilde; a scope with no energy
prints no water figure (section 2.6.12).

**Account total.** The third scope is a running total for one user, kept on
that user's own machine, in the per-user configuration folder the tool already
uses. It holds one entry per session, keyed by a one-way hash of the tool and
the session id, never the id itself. Each entry is that session's whole total,
so recording a session again replaces its own entry and a session is never
counted twice. It is written atomically (a temporary file, then a rename), it
holds numbers and hashes only, no network code reads it, and it never includes
another user's data. One command shows it and one resets it; a reset starts the
total from zero while a session still running counts only what it uses after
the reset. Until the user links an account, the line reads "your account on
this computer". This proposal does not define any cross-device total.

**Comparisons scope.** The comparisons line uses the account total, not the
response or the session, and only the section 2.5 constants: `phoneChargeWh`
12 and `carDrivingGramsCo2ePerKm` 170 in `humanEquivalencies`
(`ledBulbWatts` 10 and `laptopWatts` 50 are also allowed). It is rounded the
same way. Below one phone charge it reads "less than one phone charge"; below
one meter, "less than 1 m".

**Open before ratification.**

- Section 2.5 says equivalencies MUST be labeled educational, and rules W6 and
  W11 in section 2.6.13 ask a rendered view with water for the three required
  sentences and a way to reach the range. The short receipt no longer prints
  "Comparisons are for scale only" (2026-10-27 layout change) and leaves the sentences and the range to the detail
  command, as the 0.6.0 receipt did. Ratification must say whether that
  satisfies 2.5, W6 and W11 for a short receipt, or what one line would.
- Whether a linked account should read "your account" while the total is
  still the one on this computer.

---

## 3. Energy -> CO2e

```
gCO2e = energyKWh x gCO2ePerKWh
```

`gCO2ePerKWh` is the grid carbon intensity for the declared region from **Table 3** (section 4). Use the grid that served the inference or device workload. When unknown, use `global_average` (436 gCO2e/kWh, Ember, 2022 data).

---

## 4. Factor Tables

### Table 1 - Hardware Power Draw (TDP, Watts)

| Hardware | TDP (W) | Source |
|----------|---------|--------|
| NVIDIA H100 SXM | 700 | NVIDIA datasheet 2023 |
| NVIDIA H100 PCIe | 350 | NVIDIA datasheet 2023 |
| NVIDIA A100 SXM | 400 | NVIDIA datasheet 2021 |
| NVIDIA A100 PCIe | 300 | NVIDIA datasheet 2021 |
| NVIDIA V100 SXM | 300 | NVIDIA datasheet 2018 |
| NVIDIA RTX 4090 | 450 | NVIDIA datasheet 2022 |
| NVIDIA RTX 3090 | 350 | NVIDIA datasheet 2020 |
| NVIDIA L40S | 350 | NVIDIA datasheet 2023 |
| NVIDIA A40 | 300 | NVIDIA datasheet 2020 |
| Google TPU v4 (per chip) | 170 | Google Cloud 2023, measured mean (not a TDP) |
| Google TPU v5e (per chip) | 200 | Class estimate; Google publishes no figure |

Default (unknown hardware): **400 W** (the A100 SXM rating).

The TPU rows are not ratings. Google gives no TDP for TPU v4: 170 W is the mean
it measured in production, and 192 W is the highest it saw (Jouppi et al. 2023,
arXiv:2304.01433; Google Cloud TPU v4 documentation). So the TPU v4 row is not
an upper bound. Google's TPU v5e documentation gives no power figure at all.

### Table 2 - Token Energy Proxy (Wh per million tokens)

| Scale | Parameters | Wh / 1M tokens |
|-------|-----------|----------------|
| small | < 7B | 100 |
| medium | 7B to 70B | 500 |
| large | > 70B | 2 000 |

Class estimates by Random Knights. Earlier text said they came from published A100/H100 benchmarks, but none was ever named. These are rough order-of-magnitude figures; provide `gpuSeconds + hardware` for higher confidence.

### Table 3 - Grid Carbon Intensity (gCO2e / kWh, mixed data years)

| Region | gCO2e/kWh | Source |
|--------|-----------|--------|
| global_average | 436 | Ember, Global Electricity Review 2023 (2022 data) |
| US | 386 | EPA eGRID2021 (2021 data, CO2 only) |
| EU27 | 276 | Not confirmed; listed as EEA 2023 |
| UK | 233 | UK Government conversion factors 2020 (2018 data) |
| France | 85 | Not confirmed; listed as RTE 2023, which gives 32 |
| Germany | 385 | UBA, 2023 data (386 as published in 2025) |
| Poland | 746 | Not confirmed; listed as KOBiZE 2023, which gives 597 |
| China | 530 | Ember, Global Electricity Review 2023 (2022 data) |
| India | 713 | Ember, Global Electricity Review 2024 (2023 data) |
| Japan | 463 | Japan electric power industry, via METI (fiscal 2018 data) |
| Canada | 130 | Not confirmed; listed as CER 2023 |
| Australia | 590 | Not confirmed; listed as DISER 2023 |
| Sweden | 45 | Not confirmed; listed as Swedish Energy Agency 2023 |
| Norway | 29 | Not confirmed; listed as NVE 2023 |

The rows do not share one year or one method. Sources were checked again
on 2026-12-31 and 2027-01-01: a row names the source and data year its value
matches, and "not confirmed" means the value could not be matched to the
publisher it was listed under. The US row counts CO2 only; with methane and nitrous oxide the same
eGRID edition gives 389. Newer figures exist for most rows. Replacing a value
is a methodology change (section 6), so none moves here. Treat this table as
approximate, and use the grid operator's own figure when you have it.

### Table 4 - Measured Device Coefficients (two-term, section 2.3.1)

`a` is the per-request fixed cost in Wh per request; `b` is the marginal cost in
Wh per million tokens. Both cells carry the 95 percent interval in parentheses.
Every row is a direct board-power measurement of the named machine and applies
to that machine ONLY (section 2.3.1, scope fence).

| Device | Runtime | Model | Quantization | Phase | a, Wh per request (95% CI) | b, Wh per million tokens (95% CI) | Runs |
|--------|---------|-------|--------------|-------|---------------------------|-----------------------------------|------|
| NVIDIA GeForce RTX 3060 Laptop GPU | Ollama 0.34.0 | llama3.2:1b | Q8_0 | decode | -0.001692 (-0.004049 to 0.000665) | 99.273 (90.969 to 107.577) | 36 |
| NVIDIA GeForce RTX 3060 Laptop GPU | Ollama 0.34.0 | llama3.2:latest | Q4_K_M | decode | -0.001838 (-0.004996 to 0.001319) | 197.467 (186.343 to 208.592) | 36 |

On BOTH published rows `a` is NOT distinguishable from zero at 95 percent: the
interval straddles it. That is the result the two-term model predicts for
decode, which runs at the device's power ceiling for essentially its whole
window, and it is evidence that the shape is right where it is used rather than
an embarrassment to be rounded away. A consumer may take `a` as zero for these
rows and MUST carry the interval.

Scope, for every row above: discrete GPU board power via `nvidia-smi
power.draw`, accurate to within +/- 5 W by NVIDIA's own statement. Host CPU,
system memory and the integrated GPU are NOT measured. Batch size 1, context
8192, loaded-idle baseline subtracted, post-response power decay excluded from
both terms and published separately. Method, harness and raw samples:
`spec/measurements/2026-09-14-rtx-3060-laptop/`.

A quadratic term in tokens is significant on both measured models (p below
1e-13), so prefill energy is CONVEX in token count rather than affine and no
two-term prefill row is published here. Fitting a straight line to that gives
a NEGATIVE intercept that predicts negative energy inside the observed range,
which is not physical. A two-term prefill row returns when a device yields a
fit that passes the curvature test, or when a shape that can represent the
ramp is ratified. Until then, prefill is published BY BAND: see Table 4b.

### Table 4b - Measured Prefill Coefficients by Prompt-Length Band (section 2.3.2)

Wh per million tokens: the median and interquartile range (Q1 to Q3) of the
runs observed in that band. No curve is fitted; see section 2.3.2 for why.
Scope identical to Table 4: discrete GPU board power via `nvidia-smi
power.draw`, loaded-idle baseline subtracted, batch size 1, context 8192,
post-response power decay excluded and published separately. Method, harness
and raw samples: `spec/measurements/2026-09-14-rtx-3060-laptop/`.

| Device | Model | Quantization | Band | Prompt tokens | Runs | Median (Wh/1M tok) | IQR, Q1 to Q3 (Wh/1M tok) |
|--------|-------|---------------|------|-----------------|------|----------------------|-----------------------------|
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:1b | Q8_0 | short | 0 to < 256 | 12 | 2.474 | 1.163 to 3.591 |
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:1b | Q8_0 | medium | 256 to < 2048 | 12 | 2.848 | 2.7 to 2.894 |
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:1b | Q8_0 | long | >= 2048 | 12 | 5.897 | 5.722 to 6.015 |
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:latest | Q4_K_M | short | 0 to < 256 | 12 | 3.207 | 2.908 to 4.416 |
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:latest | Q4_K_M | medium | 256 to < 2048 | 12 | 11.282 | 10.696 to 11.409 |
| NVIDIA GeForce RTX 3060 Laptop GPU | llama3.2:latest | Q4_K_M | long | >= 2048 | 12 | 15.261 | 15.04 to 15.651 |

Per-model per-band energy grows monotonically with prompt length (short <
medium < long on both models), which is the ramp story in section 2.3.2: a
short prefill finishes before the board reaches its power ceiling and a long
one spends most of its window there. THE SCOPE FENCE applies to every row
above exactly as it applies to Table 4: measured on this laptop, never applied
to hosted inference.

No device currently has an unresolved measured phase: both measured models'
prefill moved from Table 4's 2.2.0 unresolved list to Table 4b above, and
decode was already published in Table 4. A future device whose prefill fails
the curvature test AND lacks enough runs in a band to report would still be
recorded UNRESOLVED, not NOT-APPLICABLE, per `spec/test/measured-devices.test.mjs`.

---

## 5. Confidence Levels

| Level | Meaning | Typical path |
|-------|---------|-------------|
| `high` | Direct hardware power measurement (e.g. NVIDIA SMI, IPMI, PDU). | Power meter -> kWh |
| `med` | GPU-seconds x known TDP from Table 1. | `gpuSeconds + hardware` |
| `low` | Token proxy (Table 2), FLOP proxy, or hardware not in Table 1. | `tokens`, `flops`, or unknown hardware |

Fractional confidence (0 to 1) may be substituted for the string enum when a probabilistic derivation is available.

**`high` has exactly one route in this document (2.2.0).** It is a direct
hardware power measurement of the machine that ran the work: the Table 4 path in
section 2.3.1, or an equivalent instrument reading (IPMI, a PDU, an in-line
meter) taken on that same machine. Every other path here is a proxy and caps at
`med` or `low`. A producer never raises `confidence` above `low` because an
estimate looks plausible, and never carries `high` over from a measurement of a
DIFFERENT machine: applying a Table 4 row to hardware it does not name makes the
figure `low`, not `high`, because the number is then an assumption about
transferability rather than a measurement.

### 5.1 Provenance Ladder

`provenance` says where the FACTOR came from. `confidence` (section 5) says how
the ENERGY figure itself was arrived at. They are different ladders, a record
may carry both, and neither implies the other: a `measured` factor used with a
token proxy still gives a `low` confidence energy figure.

The ladder, strongest first:

| Rung | Meaning |
|------|---------|
| `measured` | The factor was benchmarked directly, on the hardware or the surface it describes. See 2.2.0's conditions below. |
| `vendor-published` | The provider published a figure. Cite it; note any split assumptions the figure folds together. |
| `class-estimated` | Inferred from the model class. No provider figure exists. |
| `synthetic` | The producer KNOWS it generated the input the factor was derived from: a representative grid, a constant table, a seeded generator. The number is real and reproducible; what it describes was generated rather than observed. |
| `unknown` | The source cannot be characterised at all. |

`synthetic` and `unknown` are not the same claim and must not be collapsed. A
producer that generated its own input knows exactly where the number came from,
which is more than `unknown` says. Recording that as `unknown` understates a
generated input and loses the one fact a reader most needs: that nothing was
observed, deliberately, and the producer can say what it made instead. This rung
was ruled in by the owner on 2026-09-11.

**What `measured` requires (2.2.0).** The rung is not a self-assessment. A
factor may claim `measured` only when all six hold, and Table 4's entries are
gated against them by `spec/test/measured-devices.test.mjs`:

1. The instrument, its reading, and its stated accuracy are named.
2. The MEASUREMENT SCOPE says what the instrument does and does not include.
3. An idle baseline was measured and subtracted, and both are published.
4. The figure is FITTED over at least 30 runs spanning at least three token
   counts, and every term is published with a 95 percent interval by a stated
   method. A single number with no interval is not a measurement result; it is
   one observation.
5. The fit is CHECKED and the check is published: `r2`, the residual standard
   error, and a curvature test. A significant quadratic term means the affine
   model is mis-specified and the entry is NOT published.
6. The raw samples and the method are published, in enough detail that a third
   party can repeat the measurement rather than trust the number.

A factor that fails any of these is at best `class-estimated`, whatever
instrument was pointed at it.

`confidence` in a disclosure is the producer's OVERALL confidence in the energy
figure, not a per-coefficient grade. It defaults to `low` for any token-proxy
method, which is every response-surface path in section 2.4. A producer raises
it above `low` only with a measurement it can point at, never because an
estimate looks plausible.

**Schema constraint (2.1.0).** The published schema
(`spec/aieds.schema.json`, unchanged in this version) enumerates `provenance`
as `measured`, `vendor-published`, `class-estimated`, `unknown`, and the enum is
closed. A machine-validated record therefore CANNOT carry `synthetic` until a
schema revision adds it. (2.2.0 note: methodology 2.2.0 did NOT make that
revision. The schema is versioned separately, by its own `$id`, and the wording
above dates from 2.1.0, when the next methodology version and the next schema
version were expected to be one change. They were not. The schema addition is
still outstanding and still goes through section 6 governance.) Until then a producer with a generated input
stamps the nearest rung the schema does carry and says in prose that the input
was generated. The rung is normative in this methodology; the schema catches up
in its own version, by the section 6 governance route.

#### Legacy terms (2.0.0)

2.0.0 named a different four-rung ladder in this section. Those terms are
retired. Read old records with this mapping:

| 2.0.0 term | 2.1.0 rung |
|------------|-----------|
| `estimated` | `class-estimated` |
| `modeled` | `class-estimated` |
| `provider-derived` | `vendor-published` |
| `verified` | `measured` |

The mapping is for READING 2.0.0 records. New disclosures use the 2.1.0 rungs.
A 2.0.0 record stays valid and does not need rewriting: it was correct under the
version it stamps.

---

## 6. Governance

Factor tables and methodology changes are **owner-ratified** (mirrors ADR 0008 / CODEX versioning policy):

1. A methodology change (factor value, new hardware, new region, path change) **must** bump the methodology version in this file and in `mcp/src/factors.ts`.
2. All three must stay in sync: `methodology.md` version, `METHODOLOGY_VERSION` in `factors.ts`, and the version recorded in every disclosure's `methodologyVersion` field.
3. No silent drift: the CHANGELOG at the top of this file is append-only. Old versions remain in git history for auditability.
4. The schema (`aieds.schema.json`) is licensed Apache 2.0 (`LICENSE`); methodology content (`methodology.md`) and the coefficient tables are CC BY 4.0 (`LICENSE-DOCS`). Forks may adapt the methodology but must attribute and use a distinct version prefix.

---

## 7. Interoperability

AiEDs disclosures are designed to interoperate with:

- **Hugging Face `co2_eq_emissions`** - the `gCO2e` field maps to HF's `co2_eq_emissions.emissions` (unit: grams). `source` maps to HF's `source`, `compute.hardware` to `hardware_used`, and the grid region to `geographical_location`. HF's `training_type` takes "pre-training" or "fine-tuning", so it applies only when `scope` is `training`; HF's block describes training, not inference.
- **EU AI Act model documentation** - Regulation (EU) 2024/1689 asks providers of general-purpose AI models to document the "known or estimated energy consumption of the model" (Article 53(1)(a) and Annex XI, Section 1, point 2(e)). `energyKWh`, with `confidence` and `methodologyVersion`, can support that entry. The Act does not ask for carbon there, and an AiEDs record alone does not show compliance. Earlier text cited Article 13, which does not mention energy.
- **ISO 14064-1 / GHG Protocol** - it depends on who reports. Electricity bought and used by the organization that runs the hardware is its Scope 2. Scope 2 covers only energy the reporting company itself consumes, so a customer of a hosted model counts that use in Scope 3. On-site generation is Scope 1 for the operator. ISO 14064-1:2018 uses six categories rather than scopes; imported energy is Category 2.

---

## 8. Out of Scope (v1)

Deferred to v1.1+:

- Read API / SDK for ingesting disclosures from external producers.
- `.well-known/aieds.json` auto-discovery endpoint.
- Scope 3 embodied carbon (hardware manufacture).
- Real-time grid intensity (live carbon-aware scheduling).
