// The AiEDs MCP server's tools, shared by the stdio command (index.ts) and the
// hosted Cloudflare Worker (worker/). The server is stateless and keyless: every
// tool is a pure function of its arguments and the published factor table, and
// nothing a caller sends is stored or forwarded.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  HARDWARE_FACTORS,
  GRID_FACTORS,
  TOKENS_WH_PER_MILLION,
  JOULES_PER_TFLOP,
  METHODOLOGY_VERSION,
} from "./factors.js";
import { estimate, type EstimateInput } from "./estimate.js";
import { receipt, type ReceiptInput } from "./receipt.js";

/** A compiled JSON Schema check of a disclosure (ajv's ValidateFunction shape). */
export interface DisclosureValidator {
  (data: unknown): boolean;
  errors?: unknown[] | null;
}

export interface ServerOptions {
  /**
   * The schema check behind aieds_disclose. Leave it out and the tool is not
   * offered (the hosted Worker leaves it out: ajv compiles a schema by
   * generating code, which Workers do not allow).
   */
  validateDisclosure?: DisclosureValidator;
}

/** A fresh AiEDs MCP server. Connect it to any transport. */
export function createServer({ validateDisclosure }: ServerOptions = {}): Server {
  // The server reports the methodology version its factor table declares. The
  // published package carries the same version (scripts/check-npm-packages.mjs
  // holds the two equal), so a client sees one number, not two that can drift.
  const server = new Server(
    { name: "aieds", version: METHODOLOGY_VERSION },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "aieds_receipt",
        description:
          "AiEDs energy receipt for one AI chat response: energy (Wh), carbon (g CO2e), modeled water and " +
          "tree-time, from the model name and the response's token counts. Uses the per-model coefficients " +
          "(methodology 2.4), the same path as the AiEDs plugin receipt. This server cannot see token usage: " +
          "pass the provider's reported counts when you have them (tokenSource 'reported'); otherwise estimate " +
          "the whole conversation's input tokens (system prompt, earlier turns, files) and this reply's output " +
          "tokens, and leave tokenSource as 'estimated' so the receipt says so. Show the returned 'receipt' text " +
          "to the user as it is.",
        annotations: { title: "AiEDs receipt", readOnlyHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          required: ["model", "inputTokens", "outputTokens"],
          properties: {
            model: { type: "string", description: "Model id, e.g. 'claude-sonnet-4-5', 'gpt-4o', 'gemini-2.5-pro'." },
            inputTokens: { type: "number", minimum: 0, description: "Input tokens of the request, the whole context included." },
            outputTokens: { type: "number", minimum: 0, description: "Output tokens of the response, reasoning included." },
            provider: { type: "string", description: "Provider label, e.g. 'Anthropic'. Optional; the model picks the coefficient." },
            tokenSource: {
              type: "string",
              enum: ["reported", "estimated"],
              description: "'reported' for the provider's own usage figures, 'estimated' (default) for a guess.",
            },
          },
        },
      },
      {
        name: "aieds_estimate",
        annotations: { readOnlyHint: true, openWorldHint: false },
        description:
          "Estimate energy consumption (kWh) and CO2e emissions (gCO2e) for an AI subject " +
          `from compute metrics. Returns a deterministic result from the AiEDs ${METHODOLOGY_VERSION} factor tables. ` +
          "Confidence reflects the input path: gpuSeconds + known hardware -> 'med'; " +
          "tokens or flops only -> 'low'. Direct power measurement -> 'high' (not emitted by this tool). " +
          "For one chat response with a known model, use aieds_receipt instead: it prices tokens per model and matches the AiEDs plugin receipt; the token path here is the coarse fallback for a model of unknown family. " +
          "For inference it also returns a modeled water estimate (consumption, a low to high range, " +
          "confidence 'low', US avg grid water) with a one-line plain-words summary.",
        inputSchema: {
          type: "object",
          required: ["subject", "compute"],
          properties: {
            subject: {
              type: "object",
              required: ["kind", "name"],
              properties: {
                kind: { type: "string", enum: ["model", "agent", "app"] },
                name: { type: "string" },
                version: { type: "string" },
              },
            },
            compute: {
              type: "object",
              description: "Provide at least one of: gpuSeconds, flops, tokens. gpuSeconds is preferred.",
              properties: {
                gpuSeconds: { type: "number", minimum: 0, description: "Wall-clock GPU-seconds across all accelerators." },
                flops:      { type: "number", minimum: 0, description: "Total FLOPs (FP16/BF16 equivalent)." },
                tokens:     { type: "number", minimum: 0, description: "Total tokens processed (input + output)." },
                hardware:   { type: "string", description: "Hardware key from aieds_factors() hardwareFactors." },
                modelScale: {
                  type: "string",
                  enum: ["small", "medium", "large"],
                  description: "For token-based estimates: model parameter scale (<7B / 7B-70B / >70B).",
                },
              },
            },
            gridRegion: {
              type: "string",
              description: "Grid region key from aieds_factors() gridFactors. Defaults to 'global_average'.",
            },
            scope: {
              type: "string",
              enum: ["device", "usage", "inference", "training"],
              description: "Measurement boundary. Water is returned for 'inference' (the default) only.",
            },
          },
        },
      },
      {
        name: "aieds_factors",
        annotations: { readOnlyHint: true, openWorldHint: false },
        description:
          `Return the AiEDs ${METHODOLOGY_VERSION} compute-path factor tables: hardware power draw (W), ` +
          "grid carbon intensities (gCO2e/kWh), token energy proxies (Wh/1M tokens), " +
          "and the J/TFLOP constant. Use these to build disclosures manually or audit estimates.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      ...(validateDisclosure === undefined ? [] : [{
        name: "aieds_disclose",
        annotations: { readOnlyHint: true, openWorldHint: false },
        description:
          "Validate a disclosure object against aieds.schema.json (AiEDs v2 JSON Schema draft 2020-12). " +
          "Returns {conforms, errors, methodologyBadge}. The badge is a short attestation string " +
          `for display or log embedding (e.g. 'AiEDs v${METHODOLOGY_VERSION}, med confidence'). ` +
          "AiEDs disclosures are self-attested - this tool checks schema conformance only.",
        inputSchema: {
          type: "object",
          required: ["disclosure"],
          properties: {
            disclosure: {
              type: "object",
              description: "A disclosure record to validate against aieds.schema.json.",
            },
          },
        },
      }]),
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (name === "aieds_receipt") {
      const result = receipt(args as unknown as ReceiptInput);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }

    if (name === "aieds_estimate") {
      const result = estimate(args as unknown as EstimateInput);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }

    if (name === "aieds_factors") {
      const payload = {
        methodologyVersion: METHODOLOGY_VERSION,
        hardwareFactors: HARDWARE_FACTORS,
        gridFactors: GRID_FACTORS,
        tokenWhPerMillion: TOKENS_WH_PER_MILLION,
        joulesPerTflop: JOULES_PER_TFLOP,
      };
      return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] };
    }

    if (name === "aieds_disclose" && validateDisclosure !== undefined) {
      const { disclosure } = args as { disclosure: unknown };
      const conforms = validateDisclosure(disclosure);
      const errors = conforms ? [] : (validateDisclosure.errors ?? []);
      const d = disclosure as Record<string, unknown>;
      const methodologyBadge = conforms
        ? `AiEDs v${d["methodologyVersion"]}, ${d["confidence"]} confidence`
        : null;
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ conforms, errors, methodologyBadge }, null, 2),
          },
        ],
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  });

  return server;
}
