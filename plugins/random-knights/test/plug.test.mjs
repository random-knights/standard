// `aieds plug`: reads a Shelly plug on the home network and sums a run's energy.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  bench,
  benchRow,
  benchSummary,
  choosePlug,
  energyWh,
  findPlugs,
  lanHosts,
  median,
  parseCsv,
  readPlug,
  runPlug,
  summarize,
  toRow,
} from "../scripts/plug.mjs";

function fakePlug() {
  const server = http.createServer((req, res) => {
    if (req.url === "/shelly") return res.end(JSON.stringify({ name: "Shelly PC", model: "S4PL-00116US", gen: 4 }));
    if (req.url === "/rpc/Switch.GetStatus?id=0") {
      return res.end(JSON.stringify({ id: 0, output: true, apower: 123.4, voltage: 120.1, current: 1.05, aenergy: { total: 456.7 } }));
    }
    res.statusCode = 404;
    res.end();
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r(server)));
}

test("readPlug: watts, volts, amps and total Wh from Switch.GetStatus", async () => {
  const server = await fakePlug();
  try {
    const r = await readPlug(`127.0.0.1:${server.address().port}`);
    assert.deepEqual(r, { watts: 123.4, volts: 120.1, amps: 1.05, totalWh: 456.7 });
  } finally {
    server.close();
  }
});

test("findPlugs: keeps the address that answers /shelly as Gen2+", async () => {
  const server = await fakePlug();
  try {
    const host = `127.0.0.1:${server.address().port}`;
    const found = await findPlugs([host, "127.0.0.1:1"]);
    assert.deepEqual(found, [{ ip: host, name: "Shelly PC", model: "S4PL-00116US" }]);
  } finally {
    server.close();
  }
});

test("lanHosts: only private IPv4 networks, 254 addresses each", () => {
  const hosts = lanHosts({
    eth: [{ family: "IPv4", address: "192.168.1.23", internal: false }],
    lo: [{ family: "IPv4", address: "127.0.0.1", internal: true }],
    pub: [{ family: "IPv4", address: "8.8.8.8", internal: false }],
  });
  assert.equal(hosts.length, 254);
  assert.equal(hosts[0], "192.168.1.1");
  assert.equal(hosts[253], "192.168.1.254");
});

test("choosePlug: one plug, a name, none, or too many", () => {
  const a = { ip: "10.0.0.5", name: "Shelly PC", model: "m" };
  const b = { ip: "10.0.0.6", name: "Shelly TV", model: "m" };
  assert.deepEqual(choosePlug([a]), { ip: "10.0.0.5" });
  assert.deepEqual(choosePlug([a, b], "shelly tv"), { ip: "10.0.0.6" });
  assert.match(choosePlug([]).error, /no Shelly plug/);
  assert.match(choosePlug([a, b]).error, /more than one/);
});

test("summarize: energy, energy above idle and peak between two times", () => {
  const t0 = Date.parse("2026-12-14T15:00:00Z");
  let csv = "time_utc,watts,volts,amps,total_wh\n";
  for (let i = 0; i < 10; i++) csv += toRow(new Date(t0 - (10 - i) * 1000), { watts: 50, volts: "", amps: "", totalWh: "" });
  csv += toRow(new Date(t0), { watts: 150, volts: "", amps: "", totalWh: "" });
  csv += toRow(new Date(t0 + 3600000), { watts: 150, volts: "", amps: "", totalWh: "" });
  const s = summarize(parseCsv(csv), t0, t0 + 3600000);
  assert.deepEqual(s, { readings: 2, wh: 150, aboveIdleWh: 100, idleW: 50, peakW: 150 });
});

test("bench: energy above loaded idle per run, beside the estimate", async () => {
  let busy = false;
  const rows = await bench(
    { models: ["m1"], runs: 2, idleSec: 0.3, tailSec: 0.1, cooldownSec: 0, intervalMs: 10 },
    {
      read: async () => ({ watts: busy ? 150 : 50 }),
      chat: async () => {
        busy = true;
        await new Promise((r) => setTimeout(r, 300));
        busy = false;
        return { inputTokens: 20, outputTokens: 700 };
      },
      estimate: (u) => u.outputTokens / 1000,
    },
  );
  assert.equal(rows.length, 2);
  for (const r of rows) {
    assert.equal(r.idleW, 50);
    assert.equal(r.estimateWh, 0.7);
    // About 100 W above idle for about 0.3 s, so about 0.0083 Wh.
    assert.ok(r.netWh > 0.006 && r.netWh < 0.011, `net ${r.netWh}`);
    assert.ok(Math.abs(r.tailWh) < 0.001, `tail ${r.tailWh}`);
    assert.equal(r.peakW, 150);
  }
  assert.match(benchSummary(rows)[0], /^m1: 0\.0\d\d Wh measured \(median of 2/);
  assert.match(benchRow(rows[0]), /^\d{4}-.*,m1,1,/);
});

test("energyWh and median", () => {
  assert.equal(energyWh([{ t: 0, w: 100 }, { t: 3600000, w: 100 }], 0, 3600000), 100);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});

test("plug bench: one command, a fake plug and a fake Ollama, one CSV row per run", async () => {
  const plug = await fakePlug();
  const ollama = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const { model } = JSON.parse(body);
      res.end(JSON.stringify({ model, message: { content: "ok" }, done: true, prompt_eval_count: 20, eval_count: 700 }));
    });
  });
  await new Promise((r) => ollama.listen(0, "127.0.0.1", r));
  const dir = mkdtempSync(join(tmpdir(), "rk plug bench "));
  const out = join(dir, "bench.csv");
  let stdout = "";
  const io = { stdout: { write: (s) => (stdout += s) }, stderr: { write: (s) => (stdout += s) }, env: {} };
  try {
    const code = await runPlug(
      ["bench", "--model", "llama3.2:latest", "--runs", "2", "--ip", `127.0.0.1:${plug.address().port}`,
        "--host", `http://127.0.0.1:${ollama.address().port}`, "--idle", "0.2", "--tail", "0.1", "--cooldown", "0", "--out", out],
      io,
    );
    assert.equal(code, 0, stdout);
    const lines = readFileSync(out, "utf8").trim().split("\n");
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^time_utc,model,run,/);
    assert.match(lines[1], /,llama3\.2:latest,1,/);
    assert.match(stdout, /llama3\.2:latest: .* Wh measured \(median of 2/);
  } finally {
    plug.close();
    ollama.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
