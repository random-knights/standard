// Recompute summary.json from raw/bench.csv. No dependencies, no network.
// Usage, from this directory's parent: node harness/summarise.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const [head, ...lines] = readFileSync(join(dir, "raw/bench.csv"), "utf8").trim().split(/\r?\n/);
const cols = head.split(",");
const rows = lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], i < 2 ? v : Number(v)])));

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r4 = (n) => Number(n.toFixed(4));

const models = [...new Set(rows.map((r) => r.model))].map((model) => {
  const rs = rows.filter((r) => r.model === model);
  const net = rs.map((r) => r.net_wh);
  const est = rs.map((r) => r.aieds_estimate_wh);
  const netMedian = median(net);
  const estMedian = median(est);
  return {
    model,
    runs: rs.length,
    inputTokens: median(rs.map((r) => r.input_tokens)),
    outputTokensMedian: median(rs.map((r) => r.output_tokens)),
    secondsMedian: r4(median(rs.map((r) => r.seconds))),
    outputTokensPerSecondMedian: r4(median(rs.map((r) => r.output_tokens / r.seconds))),
    loadedIdleW: rs[0].idle_w,
    avgWMedian: r4(median(rs.map((r) => r.avg_w))),
    peakWMax: Math.max(...rs.map((r) => r.peak_w)),
    netWhMedian: r4(netMedian),
    netWhMin: Math.min(...net),
    netWhMax: Math.max(...net),
    netWhPerMillionOutputTokensMedian: r4(median(rs.map((r) => (r.net_wh / r.output_tokens) * 1e6))),
    tailWhMedian: r4(median(rs.map((r) => r.tail_wh))),
    tailShareOfNetPctMedian: r4(median(rs.map((r) => (r.tail_wh / r.net_wh) * 100))),
    aiedsEstimateWhMedian: r4(estMedian),
    measuredOverEstimate: Number((netMedian / estMedian).toFixed(2)),
  };
});

writeFileSync(
  join(dir, "summary.json"),
  JSON.stringify({ source: "raw/bench.csv", computedBy: "harness/summarise.mjs", models }, null, 2) + "\n",
);
