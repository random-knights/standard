# What a real AiEDs response looks like

Every figure on this page was printed by the code in this repository, not
typed. `scripts/gen-readme-examples.mjs` writes it, and CI reruns that
script with `--check` and fails if any byte here differs from what the code
prints now. To regenerate after a change:

```bash
cd mcp && npm install && npm run build && cd ..
node scripts/gen-readme-examples.mjs
```

A sample from a test session, not a measurement: the committed fixture
`plugins/random-knights/test/fixtures/session-owner-sample.jsonl`
(three calls to one Claude model, token counts only, no real prompt or reply
text), run with an empty account, so the account line equals the session
line.

## The receipt

The receipt for the test session, in the same words and layout the plugin
prints after a response:

```bash
node plugins/random-knights/scripts/aieds.mjs receipt --transcript plugins/random-knights/test/fixtures/session-owner-sample.jsonl
```

```text
AiEDs energy receipt
                               energy  carbon      water   tree-time
this response                  ~50 Wh  ~20 g CO2e  ~0.2 L  ~8 h
this session                   ~60 Wh  ~30 g CO2e  ~0.3 L  ~10 h
your account on this computer  ~60 Wh  ~30 g CO2e  ~0.3 L  ~10 h

Your account so far is about 5 phone charges, or about 200 m of driving.

A guess, not a measurement. Cached text counted as free.
```

In a terminal the figures are in color. The pictures are drawn from the
CLI's own color codes (`AIEDS_COLOR=always`, `COLORTERM=truecolor`), so the
colors are the receipt's real ones.

Default theme, for dark terminals:

![The sample receipt in the default orange theme](receipt-dark.svg)

`AIEDS_THEME=light`, for light terminals:

![The sample receipt in the light maroon theme](receipt-light.svg)

## The disclosure record

`--json` prints the same session as one JSON object of unrounded numbers.
Its `record` is an AiEDs disclosure, saved here as
[session-owner-sample.aieds.json](session-owner-sample.aieds.json). CI
validates it against [spec/aieds.schema.json](../../spec/aieds.schema.json).

```bash
node plugins/random-knights/scripts/aieds.mjs receipt --transcript plugins/random-knights/test/fixtures/session-owner-sample.jsonl --json
```

```json
{
  "id": "aieds:claude:session:c8203c37f64cbcec9e33f3b86e071581",
  "subject": {
    "kind": "agent",
    "name": "Claude Code"
  },
  "scope": "inference",
  "window": "PT1S",
  "compute": {
    "tokens": 3526500
  },
  "energyKWh": 0.620658,
  "gCO2e": 266.262282,
  "gridIntensity": {
    "gCO2ePerKWh": 429,
    "region": "global_average"
  },
  "confidence": "low",
  "provenance": "class-estimated",
  "methodologyVersion": "2.5.1",
  "source": "aieds-cli 0.9.0",
  "generatedAt": "2026-11-30T15:26:28.343Z",
  "water": {
    "waterL": 3.02881104,
    "siteL": 0.22343688,
    "gridL": 2.80537416,
    "rangeL": {
      "low": 1.09856466,
      "high": 7.0134354000000005
    },
    "basis": "consumption",
    "siteWueLPerKWh": 0.36,
    "gridWaterLPerKWh": 4.52,
    "gridBasis": "default",
    "confidence": "low",
    "comparison": {
      "unit": "teaspoon",
      "value": 605.762208
    },
    "factorsVersion": "2.5.1"
  }
}
```

The record is the full count of methodology section 2.4.1, so it is larger
than the receipt above, which counts cached text as free (the proposed rule
in section 2.7). `generatedAt` is when this sample was written; it is the
one value the check does not compare.

## One MCP call

`aieds_estimate` on the MCP server in [mcp/](../../mcp/README.md), over
stdio, with the request documented in the MCP README. The response is the
`text` of the one content item the server returns.

Request (`tools/call` arguments):

```json
{
  "subject": {
    "kind": "model",
    "name": "my-model",
    "version": "1.0"
  },
  "compute": {
    "gpuSeconds": 3600,
    "hardware": "NVIDIA H100 SXM"
  },
  "gridRegion": "EU27"
}
```

Response:

```json
{
  "energyKWh": 0.7,
  "gCO2e": 193.2,
  "confidence": "med",
  "methodologyVersion": "2.5.1",
  "gridIntensity": {
    "gCO2ePerKWh": 276,
    "region": "EU27"
  },
  "notes": [],
  "water": {
    "waterMl": {
      "low": 1238.9999999999998,
      "default": 3416,
      "high": 7910
    },
    "teaspoons": {
      "low": 247.79999999999995,
      "default": 683.2,
      "high": 1582
    },
    "basis": "US avg",
    "confidence": "low",
    "line": "Water: about 3.4 L (1.2 to 7.9 L). Modeled estimate.",
    "requiredCopy": "Water is a modeled estimate."
  }
}
```
