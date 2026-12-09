// aieds_receipt is held to the plugin, figure for figure and word for word.
//
// The plugin (plugins/random-knights) prints every AiEDs receipt through the
// vendored reference library and its one formatter. This server carries its own
// copy of the response-surface arithmetic and the one-figure rounding (it has no
// dependency on either), so these tests load both of them from the checkout and
// fail the moment the two disagree.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import {
  formatCarbon,
  formatEnergy,
  formatTreeTime,
  formatWater,
  receipt,
  ESTIMATED_TOKENS_LINE,
} from "../receipt.js";
import { estimate } from "../estimate.js";
import { createServer } from "../server.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

const repo = new URL("../../../", import.meta.url);
const load = async (path: string): Promise<Record<string, any>> =>
  import(pathToFileURL(new URL(path, repo).pathname).href);

const lib = await load("plugins/random-knights/vendor/lib/dist/index.js");
const core = await load("plugins/random-knights/scripts/core.mjs");

const CASES = [
  { provider: "Anthropic", model: "claude-opus-4-1", inputTokens: 40000, outputTokens: 1500 },
  { provider: "Anthropic", model: "claude-sonnet-4-5", inputTokens: 1200, outputTokens: 300 },
  { provider: "OpenAI", model: "gpt-4o", inputTokens: 40000, outputTokens: 1500 },
  { provider: "OpenAI", model: "o3-mini", inputTokens: 9000, outputTokens: 7000 },
  { provider: "GoogleAI", model: "gemini-2.0-flash", inputTokens: 412, outputTokens: 890 },
  { provider: "xAI", model: "grok-4", inputTokens: 25000, outputTokens: 2000 },
  { provider: "Other", model: "some-local-model", inputTokens: 5000, outputTokens: 500 },
  { provider: "Anthropic", model: "claude-opus-4-1", inputTokens: 3_000_000, outputTokens: 90_000 },
  { provider: "Anthropic", model: "claude-haiku-4-5", inputTokens: 0, outputTokens: 0 },
];

describe("aieds_receipt figures match the reference library", () => {
  for (const c of CASES) {
    it(`${c.model}, ${c.inputTokens} in, ${c.outputTokens} out`, () => {
      const ours = receipt(c);
      const ref = lib.disclosureFromResponse(c);
      assert.strictEqual(ours.energyWh, ref.energyWh);
      assert.strictEqual(ours.carbonGrams, ref.carbonGrams);
      assert.strictEqual(ours.treeTimeMinutes, ref.treeTimeMinutes);
      assert.strictEqual(ours.provenance, ref.provenance);
      assert.strictEqual(ours.citation, ref.citation);
      assert.strictEqual(ours.confidence, "low");
      const refWater = lib.waterFromEnergyWh(ref.energyWh);
      assert.strictEqual(ours.water?.waterMl.default ?? null, refWater?.waterMl.default ?? null);
    });
  }
});

describe("aieds_receipt figures match the plugin receipt", () => {
  for (const c of CASES) {
    it(`${c.model}: the same rounded cells the plugin prints`, () => {
      const ours = receipt(c);
      const d = core.disclose([
        {
          id: "t",
          model: c.model,
          provider: c.provider,
          turn: 1,
          count: 1,
          usage: {
            input_tokens: c.inputTokens,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 0,
            output_tokens: c.outputTokens,
          },
        },
      ]);
      assert.strictEqual(formatEnergy(ours.energyWh), core.formatEnergy(d.counted.energyWh));
      assert.strictEqual(formatCarbon(ours.carbonGrams), core.formatCarbon(d.counted.carbonGrams));
      assert.strictEqual(formatTreeTime(ours.treeTimeMinutes), core.formatTreeTime(d.counted.treeTimeMinutes));
      if (d.counted.waterMl > 0) {
        assert.strictEqual(formatWater(ours.water!.waterMl.default), core.formatWater(d.counted.waterMl));
      }
      assert.strictEqual(ours.receipt.includes("No published figure"), d.noFigure.length > 0);
    });
  }

  it("the one-figure formatters agree with the plugin across every unit step", () => {
    const values = [
      0, 0.004, 0.049, 0.05, 0.095, 0.95, 0.96, 1, 1.5, 9.5, 9.96, 10, 45, 99.5, 100, 230, 950, 960,
      999, 1000, 1499, 2500, 9999, 12345, 99_999, 950_000, 999_999, 1e6, 3.3e6, 2e9, 525_600, 2_000_000,
    ];
    for (const v of values) {
      assert.strictEqual(formatEnergy(v), core.formatEnergy(v), `energy ${v}`);
      assert.strictEqual(formatCarbon(v), core.formatCarbon(v), `carbon ${v}`);
      assert.strictEqual(formatWater(v), core.formatWater(v), `water ${v}`);
      assert.strictEqual(formatTreeTime(v), core.formatTreeTime(v), `tree ${v}`);
    }
  });
});

describe("aieds_receipt text", () => {
  it("says when the token counts are an estimate, and not when they are reported", () => {
    const c = CASES[0];
    assert.ok(receipt(c).receipt.includes(ESTIMATED_TOKENS_LINE));
    assert.strictEqual(receipt(c).tokenSource, "estimated");
    const reported = receipt({ ...c, tokenSource: "reported" });
    assert.ok(!reported.receipt.includes(ESTIMATED_TOKENS_LINE));
    assert.strictEqual(reported.tokenSource, "reported");
  });

  it("reads as plain text with the plugin's title and basis", () => {
    const text = receipt({ ...CASES[0], tokenSource: "reported" }).receipt;
    assert.strictEqual(
      text,
      "AiEDs energy receipt\n" +
        "This response: ~8 Wh energy, ~3 g CO2e, ~40 mL water, ~1 h of tree-time.\n" +
        "A guess, not a measurement.",
    );
  });

  it("makes no water claim when there is no energy", () => {
    const r = receipt({ model: "claude-haiku-4-5", inputTokens: 0, outputTokens: 0 });
    assert.ok(!r.receipt.includes("water"));
  });

  it("refuses a missing model and a negative or non-numeric count", () => {
    assert.throws(() => receipt({ model: "", inputTokens: 1, outputTokens: 1 }), /model is required/);
    assert.throws(() => receipt({ model: "gpt-4o", inputTokens: -1, outputTokens: 1 }), /inputTokens/);
    assert.throws(
      () => receipt({ model: "gpt-4o", inputTokens: 1, outputTokens: "12" as unknown as number }),
      /outputTokens/,
    );
  });
});

describe("the 10x gap is a path choice, not a table error", () => {
  it("aieds_estimate's token path is the coarse fallback and reads far above the per-model path", () => {
    const c = CASES[0];
    const perModel = receipt(c).energyWh;
    const fallback =
      estimate({
        subject: { kind: "model", name: c.model },
        compute: { tokens: c.inputTokens + c.outputTokens, modelScale: "large" },
      }).energyKWh * 1000;
    assert.ok(fallback > perModel * 5, `fallback ${fallback} Wh vs per-model ${perModel} Wh`);
  });
});

describe("createServer", () => {
  async function connect(options = {}) {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = createServer(options);
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }

  it("offers aieds_disclose only with a schema check (the hosted Worker has none)", async () => {
    const hosted = await connect();
    const names = (await hosted.listTools()).tools.map((t) => t.name);
    assert.deepStrictEqual(names, ["aieds_receipt", "aieds_estimate", "aieds_factors"]);
    const withCheck = await connect({ validateDisclosure: Object.assign(() => true, { errors: null }) });
    assert.ok((await withCheck.listTools()).tools.some((t) => t.name === "aieds_disclose"));
  });

  it("answers aieds_receipt over MCP with the plugin's figures", async () => {
    const client = await connect();
    const c = CASES[2];
    const result = await client.callTool({ name: "aieds_receipt", arguments: c });
    const body = JSON.parse((result.content as { text: string }[])[0].text);
    assert.strictEqual(body.energyWh, lib.disclosureFromResponse(c).energyWh);
    assert.match(body.receipt, /^AiEDs energy receipt\n/);
  });
});
