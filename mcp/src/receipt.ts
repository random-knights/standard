// The aieds_receipt tool: a short AiEDs receipt for one chat response, from a
// model name and token counts (methodology 2.4, the response-surface path).
//
//   energyWh = inTok/1000 x whPer1kIn[model] + outTok/1000 x whPer1kOut[model]
//   energyWh x= pue[model]
//   carbonG  = energyWh/1000 x responseSurfacePinned (429)
//   treeMin  = carbonG / matureReferenceTreeCo2eGramsPerYear x minutesPerYear
//   water    = section 2.6, from the same energy
//
// This is the path the plugin and the `aieds` command print every receipt
// with, so one chat priced here and priced by the plugin gives the same
// figures. aieds_estimate's token path (section 2.3) is the coarse fallback for
// a model of unknown family and reads about ten times higher for the same
// tokens; it is the wrong path for a chat response with a known model.
//
// The server carries no dependency on the reference library or the plugin. The
// coefficients come from spec/v2/aieds-factors.json through ./factors.js, and
// the arithmetic and the one-figure rounding are pinned to the vendored library
// and the plugin's formatter by src/test/receipt.test.ts, so they cannot drift
// without a test failing.
//
// The server never sees the host's token usage. The counts are whatever the
// caller passes; in a chat app that is usually the assistant's own estimate,
// and the receipt says so unless the caller marks them as reported.

import {
  IMPACT_MODEL_VERSION,
  MATURE_REFERENCE_TREE_CO2E_GRAMS_PER_YEAR,
  METHODOLOGY_VERSION,
  MINUTES_PER_YEAR,
  RESPONSE_SURFACE_GRID_GRAMS_PER_KWH,
  energyProfileForModel,
  type AiedsConfidenceTier,
} from "./factors.js";
import { waterFromEnergyKWh, type WaterEstimate } from "./water.js";

export interface ReceiptInput {
  /** Model id, for example "claude-sonnet-4-5" or "gpt-4o". Picks the coefficient by prefix. */
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** A label only; the coefficient is chosen by model. */
  provider?: string;
  /**
   * "reported": the counts came from the provider's own usage figures.
   * "estimated" (the default): someone, usually the assistant, guessed them.
   */
  tokenSource?: "reported" | "estimated";
}

export interface ReceiptResult {
  /** The receipt to show, plain text, ready to paste under a reply. */
  receipt: string;
  energyWh: number;
  carbonGrams: number;
  treeTimeMinutes: number;
  water: WaterEstimate | null;
  model: string;
  provider?: string;
  inputTokens: number;
  outputTokens: number;
  tokenSource: "reported" | "estimated";
  /** Where the coefficient came from (methodology 5.1). */
  provenance: AiedsConfidenceTier;
  /** Confidence in the energy figure: always low, this path is a token proxy. */
  confidence: "low";
  citation: string;
  methodologyVersion: string;
  aiedsImpactModelVersion: string;
  notes: string[];
}

function count(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a number of tokens, 0 or more.`);
  }
  return Math.floor(value);
}

// -- One-figure formatting --------------------------------------------------------
//
// The same rule as the plugin's receipt (plugins/random-knights/scripts/core.mjs,
// methodology 2.7): one significant figure with a "~", units stepping up so the
// number stays small. receipt.test.ts holds every function here equal to the
// plugin's for a spread of values.

function withSeparators(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function oneFigure(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(x));
  return Math.round(Number((x / p).toFixed(9))) * p;
}

export function oneFigureText(x: number): string {
  const r = oneFigure(x);
  if (r === 0) return "0";
  const e = Math.floor(Math.log10(r) + 1e-9);
  return e >= 0 ? withSeparators(r) : r.toFixed(-e);
}

interface Step {
  unit: string;
  perBase: number;
  limit: number;
  one?: string;
}

function approx(base: number, steps: readonly Step[]): string {
  if (!Number.isFinite(base) || base <= 0) return `0 ${steps[0].unit}`;
  let i = 0;
  while (i < steps.length - 1 && base >= steps[i].limit) i += 1;
  while (
    i < steps.length - 1 &&
    oneFigure(base / steps[i].perBase) * steps[i].perBase >= steps[i].limit
  ) {
    i += 1;
  }
  const text = oneFigureText(base / steps[i].perBase);
  const unit = text === "1" && steps[i].one ? steps[i].one : steps[i].unit;
  return `~${text} ${unit}`;
}

const MIN_PER_DAY = 60 * 24;
const ENERGY_STEPS: readonly Step[] = [
  { unit: "Wh", perBase: 1, limit: 1000 },
  { unit: "kWh", perBase: 1e3, limit: 1e6 },
  { unit: "MWh", perBase: 1e6, limit: Infinity },
];
const CARBON_STEPS: readonly Step[] = [
  { unit: "g CO2e", perBase: 1, limit: 1000 },
  { unit: "kg CO2e", perBase: 1e3, limit: 1e6 },
  { unit: "t CO2e", perBase: 1e6, limit: Infinity },
];
const WATER_STEPS: readonly Step[] = [
  { unit: "mL", perBase: 1, limit: 100 },
  { unit: "L", perBase: 1e3, limit: Infinity },
];
const TREE_STEPS: readonly Step[] = [
  { unit: "min", perBase: 1, limit: 60 },
  { unit: "h", perBase: 60, limit: 48 * 60 },
  { unit: "days", one: "day", perBase: MIN_PER_DAY, limit: 365 * MIN_PER_DAY },
  { unit: "years", one: "year", perBase: 365 * MIN_PER_DAY, limit: Infinity },
];

export const formatEnergy = (wh: number): string => approx(wh, ENERGY_STEPS);
export const formatCarbon = (g: number): string => approx(g, CARBON_STEPS);
export const formatWater = (ml: number): string => approx(ml, WATER_STEPS);
export const formatTreeTime = (min: number): string => approx(min, TREE_STEPS);

// -- The receipt ---------------------------------------------------------------

export const RECEIPT_TITLE = "AiEDs energy receipt";
export const RECEIPT_BASIS = "A guess, not a measurement.";
export const ESTIMATED_TOKENS_LINE =
  "The token counts are the assistant's own estimate, not the provider's usage figures.";

export function receipt(input: ReceiptInput): ReceiptResult {
  if (typeof input?.model !== "string" || input.model.trim().length === 0) {
    throw new Error("model is required, for example \"claude-sonnet-4-5\" or \"gpt-4o\".");
  }
  const model = input.model.trim();
  const inputTokens = count(input.inputTokens, "inputTokens");
  const outputTokens = count(input.outputTokens, "outputTokens");
  const tokenSource = input.tokenSource === "reported" ? "reported" : "estimated";

  const profile = energyProfileForModel(model);
  const energyWh =
    ((inputTokens / 1000) * profile.whPer1kIn +
      (outputTokens / 1000) * profile.whPer1kOut) *
    profile.pue;
  const carbonGrams = (energyWh / 1000) * RESPONSE_SURFACE_GRID_GRAMS_PER_KWH;
  const treeTimeMinutes =
    carbonGrams <= 0
      ? 0
      : (carbonGrams / MATURE_REFERENCE_TREE_CO2E_GRAMS_PER_YEAR) * MINUTES_PER_YEAR;
  const water = waterFromEnergyKWh(energyWh / 1000);
  const waterMl = water ? water.waterMl.default : 0;

  const inTable = profile.matchPrefixes.length > 0;
  const noFigure = !inTable || profile.confidence === "unknown";

  // Plain text that reads the same in a chat bubble and a terminal.
  const cells = [
    `${formatEnergy(energyWh)} energy`,
    `${formatCarbon(carbonGrams)}`,
    // No energy means no water claim (methodology 2.6.12).
    ...(waterMl > 0 ? [`${formatWater(waterMl)} water`] : []),
    `${formatTreeTime(treeTimeMinutes)} of tree-time`,
  ];
  const lines = [RECEIPT_TITLE, `This response: ${cells.join(", ")}.`, RECEIPT_BASIS];
  if (noFigure) lines.push(`No published figure for ${model}, so a general guess is used.`);
  if (tokenSource === "estimated") lines.push(ESTIMATED_TOKENS_LINE);

  return {
    receipt: lines.join("\n"),
    energyWh,
    carbonGrams,
    treeTimeMinutes,
    water,
    model,
    ...(input.provider ? { provider: input.provider } : {}),
    inputTokens,
    outputTokens,
    tokenSource,
    provenance: profile.confidence,
    confidence: "low",
    citation: profile.citation,
    methodologyVersion: METHODOLOGY_VERSION,
    aiedsImpactModelVersion: IMPACT_MODEL_VERSION,
    notes: [
      "Energy is modeled first from per-model coefficients; carbon is derived from energy.",
      "Energy and carbon are modeled estimates.",
      "Tree-Time and equivalents are educational comparisons.",
      ...(water ? [water.requiredCopy] : []),
    ],
  };
}
