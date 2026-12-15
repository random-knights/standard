# Measured energy record: whole PC at the wall, RTX 3060 Laptop, Ollama, 3 models

Raw data and method for a wall-socket measurement of local inference, taken
2026-12-15 with a Shelly smart plug and `aieds plug bench`. Everything this
document quotes is recomputed from `raw/bench.csv` by `harness/summarise.mjs`.

> **THIS IS A RECORD, NOT A COEFFICIENT.** Nothing here is in
> `spec/v2/aieds-factors.json`, nothing here changes `spec/methodology.md`, and
> no receipt changes because of it. Five runs of one prompt per model is too
> thin to fit the two-term shape of methodology 2.3.1, and wall power is a
> different measurement scope from the dGPU board power that Table 4 carries.

## The scope fence

**These numbers describe one PC.** They describe only the hardware, runtime and
models named here. They MUST NOT be applied to any other system, and in
particular MUST NOT be applied to hosted inference or to anyone else running the
same model name (methodology 2.3.1). A model name does not identify the machine
it runs on.

## What was measured, and what was not

The plug sits between the wall socket and the laptop's power adapter, so every
figure is **whole-system power at the wall**: GPU, CPU, memory, display, fans,
storage and the adapter's own losses.

| Included | Not included, or not controlled |
|---|---|
| Everything the power adapter draws from the socket | Battery state: a laptop can charge or discharge during a run, and this was not recorded |
| Adapter conversion losses | Anything else on the same desk not plugged into this plug |
| | Background work on the PC during a run (the operator was asked to leave it alone, nothing enforced it) |

Every figure is net of a **loaded idle** baseline: model resident, no request in
flight, 60 s, measured per model just before its runs.

## Instrument

- Shelly Gen2+ smart plug, read over its local HTTP RPC,
  `/rpc/Switch.GetStatus?id=0`, field `apower` (W).
- Polled every 500 ms. `apower` is the plug's own reading at poll time.
- **The plug's stated accuracy was not checked for this record** and none is
  claimed. Treat the absolute figures as indicative and the run-to-run spread
  as the better-supported number.

## The machine

| Field | Value | Source |
|---|---|---|
| Accelerator | NVIDIA GeForce RTX 3060 Laptop GPU | `nvidia-smi --query-gpu=name,driver_version --format=csv` |
| Driver | 527.99 | same |
| Serving runtime | Ollama 0.40.22 | `ollama --version` |
| Models | `llama3.2:latest`, `hermes3`, `qwen3:8b` (default tags) | bench command |
| Quantization | NOT RECORDED | |
| GPU/CPU layer split | NOT RECORDED (`ollama ps` was not captured) | |
| Context length | 8192 via `OLLAMA_CONTEXT_LENGTH`, set by the operator before this bench | operator, not captured by the tool |
| Host CPU, RAM, OS | NOT RECORDED this time | |

**Is this the same machine as `../2026-09-14-rtx-3060-laptop/`?** Very likely:
same GPU model and the same driver, 527.99. It is NOT confirmed, because the
host CPU and OS were not captured here. The runtime has changed since then,
Ollama 0.34.0 to 0.40.22, so even on the same laptop the two records describe
different software.

## Method

`aieds plug bench --model llama3.2:latest,hermes3,qwen3:8b --runs 5`, defaults
otherwise (`plugins/random-knights/scripts/plug.mjs`, merged in PR 147). Per
model:

1. Warm-up chat "Say OK." so the model is resident and the cold load is NOT in
   any run.
2. 15 s cooldown, then 60 s of loaded idle. Its mean is `idle_w`.
3. Five runs of the prompt "Write 500 words about coral reefs.", 15 s apart.
   Each run is sampled from the request send (`t0`) to 5 s after the reply
   (`t2`), so the post-response power decay is inside the run.
4. `net_wh` = trapezoidal energy over `t0..t2` minus `idle_w` times that
   window. `tail_wh` is the same over the last 5 s only, published so the size
   of the decay is a number.
5. `aieds_estimate_wh` is what an AiEDs receipt reports for the same call today:
   `disclose([callFromUsage({ provider: "Ollama", model, inputTokens, outputTokens })]).energyWh`.
   All three models fall to the factor table's unknown profile.

Token counts are Ollama's own `prompt_eval_count` and `eval_count`. For
`qwen3:8b` the output count includes its thinking tokens.

## Results

Medians of 5 runs. Range is min to max.

| Model | Output tokens | Tokens/s | Loaded idle | Net Wh | Range | AiEDs estimate | Measured / estimate |
|---|---|---|---|---|---|---|---|
| llama3.2:latest | 734 | 68.9 | 55.7 W | 0.167 | 0.155 to 0.188 | 0.517 | 0.32 |
| hermes3 | 679 | 23.4 | 57.0 W | 0.635 | 0.599 to 0.763 | 0.476 | 1.33 |
| qwen3:8b | 1268 | 13.4 | 57.9 W | 1.418 | 1.316 to 1.666 | 0.886 | 1.60 |

Net Wh per million output tokens, median: 242 (llama3.2:latest), 935
(hermes3), 1096 (qwen3:8b). The prompt is 17 to 33 tokens, so these are
decode-dominated runs; they say nothing about long prompts.

Tail share of net energy, median: 11.9%, 5.4%, 1.5%.

### What the numbers do and do not show

- The single unknown-profile estimate is **3x high** for the 3B model and **1.3x
  to 1.6x low** for the two 8B models on this PC. One fallback figure cannot
  fit models that differ by about 4.5x in measured energy per token. That is a finding
  about the fallback, and it is evidence for a future owner decision; it does
  not by itself change any figure.
- `qwen3:8b` decoded at about 13 tokens/s and drew a LOWER average wall power
  than `hermes3` (108 W against 124 W) while taking more energy per token. One
  possible cause is some of its layers running on the CPU on a 6 GB GPU. This
  was not checked, and the figure should not be read as qwen3's GPU cost.

### One comparison, made carefully

The 2026-09-14 record fits `llama3.2:latest` (Q4_K_M, Ollama 0.34.0) decode at
197 Wh per million tokens (95% CI 186 to 209) of **dGPU board power only, tail
excluded**. This record's 242 Wh per million output tokens is **whole system at
the wall, tail included**, on a newer Ollama with an unrecorded quantization.
The wall figure being somewhat above the board figure is the direction one
would expect, but the two are different scopes and different software, so this
is a consistency check and not a validation of either.

## Repeating this

From a clone of this repository with node 20 or newer, a Shelly Gen2+ plug
feeding the PC, and Ollama running:

```
aieds plug bench --model llama3.2:latest,hermes3,qwen3:8b --runs 5 --ip <plug address>
```

Recompute the summary from the committed raw file, and check it matches:

```
cd spec/measurements/2026-12-15-rtx-3060-laptop-wall
node harness/summarise.mjs
git diff --exit-code summary.json
```

## Files

| Path | What it is |
|---|---|
| `raw/bench.csv` | The bench output, verbatim, one row per run |
| `harness/summarise.mjs` | `raw/bench.csv` to `summary.json`. No network, no dependencies. |
| `summary.json` | Per-model medians and ranges computed from the raw file |

## Known limits

- 5 runs of one short prompt per model. Enough to see a 3x gap, not enough for
  a coefficient or an interval.
- Plug accuracy not checked. 500 ms polling.
- Battery state, quantization, GPU/CPU split, host CPU and OS not recorded.
- Whole-system wall power: background activity on the PC lands in the figures.
- Ambient temperature unknown.
