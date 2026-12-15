// `aieds plug`: measured wall power for one computer, from a Shelly Gen2+ smart
// plug (for example the Shelly Plug US Gen4) on the same home network.
//
//   aieds plug find                          lists the Shelly plugs it can see
//   aieds plug log [--ip <a>] [--name <n>]   saves one reading a second to a CSV
//   aieds plug summary [--from <t>] [--to <t>]
//                                            energy between two times, and the
//                                            part above idle, for one AI run
//   aieds plug bench --model <a,b> [--runs 5]
//                                            runs the same Ollama prompt
//                                            several times per model and saves
//                                            each run's measured energy above
//                                            idle beside its AiEDs estimate
//
// It reads the plug's local RPC (`/rpc/Switch.GetStatus?id=0`) and, for bench,
// the user's own Ollama endpoint, and nothing else.
// No cloud, no account, no sign-in. The readings stay in the CSV on this
// computer; nothing is sent. Compare the summary of a run with the receipt that
// `aieds receipt` prints for the same run: one is measured at the wall, the
// other is the AiEDs estimate.

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";

const HEADER = "time_utc,watts,volts,amps,total_wh\n";
const BENCH_HEADER =
  "time_utc,model,run,seconds,input_tokens,output_tokens,idle_w,avg_w,peak_w,net_wh,tail_wh,aieds_estimate_wh\n";
const BENCH_PROMPT = "Write 500 words about coral reefs.";
const PRIVATE_V4 = /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      out[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

/** One reading from the plug. */
export async function readPlug(host, fetchImpl = fetch) {
  const res = await fetchImpl(`http://${host}/rpc/Switch.GetStatus?id=0`, {
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`plug answered HTTP ${res.status}`);
  const s = await res.json();
  if (typeof s.apower !== "number") throw new Error("plug sent no power reading");
  return {
    watts: s.apower,
    volts: s.voltage ?? "",
    amps: s.current ?? "",
    totalWh: s.aenergy?.total ?? "",
  };
}

export function toRow(time, r) {
  return `${time.toISOString()},${r.watts},${r.volts},${r.amps},${r.totalWh}\n`;
}

export function parseCsv(text) {
  return text
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const [t, w] = line.split(",");
      return { t: Date.parse(t), w: Number(w) };
    })
    .filter((r) => Number.isFinite(r.t) && Number.isFinite(r.w));
}

/**
 * Energy in Wh between two times (trapezoids), and the part above idle. Idle
 * is the mean of the lowest 10% of every reading in the file.
 */
export function summarize(rows, fromMs, toMs) {
  const all = [...rows].sort((a, b) => a.t - b.t);
  const sorted = all.map((r) => r.w).sort((a, b) => a - b);
  const n = Math.max(1, Math.floor(sorted.length * 0.1));
  const idleW = sorted.length ? sorted.slice(0, n).reduce((s, w) => s + w, 0) / n : 0;
  const span = all.filter((r) => r.t >= fromMs && r.t <= toMs);
  let wh = 0;
  let aboveIdleWh = 0;
  for (let i = 1; i < span.length; i++) {
    const hours = (span[i].t - span[i - 1].t) / 3600000;
    const avg = (span[i].w + span[i - 1].w) / 2;
    wh += avg * hours;
    aboveIdleWh += Math.max(0, avg - idleW) * hours;
  }
  const peakW = span.reduce((m, r) => Math.max(m, r.w), 0);
  return { readings: span.length, wh, aboveIdleWh, idleW, peakW };
}

/** Every address on this computer's private IPv4 networks (x.x.x.1 to x.x.x.254). */
export function lanHosts(nets = networkInterfaces()) {
  const hosts = new Set();
  for (const list of Object.values(nets)) {
    for (const n of list ?? []) {
      if (n.family !== "IPv4" && n.family !== 4) continue;
      if (n.internal || !PRIVATE_V4.test(n.address)) continue;
      const base = n.address.split(".").slice(0, 3).join(".");
      for (let i = 1; i < 255; i++) hosts.add(`${base}.${i}`);
    }
  }
  return [...hosts];
}

/** Asks each address for /shelly; a Shelly Gen2+ device answers with its name and model. */
export async function findPlugs(hosts = lanHosts(), fetchImpl = fetch) {
  const found = [];
  const queue = [...hosts];
  async function worker() {
    while (queue.length) {
      const host = queue.shift();
      try {
        const res = await fetchImpl(`http://${host}/shelly`, { signal: AbortSignal.timeout(1500) });
        if (!res.ok) continue;
        const d = await res.json();
        if (d && d.gen >= 2) found.push({ ip: host, name: d.name ?? "", model: d.model ?? "" });
      } catch {
        // Not a plug, or nothing there.
      }
    }
  }
  await Promise.all(Array.from({ length: 64 }, worker));
  return found.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
}

/** Picks the one plug to log: --name if given, else the only plug found. */
export function choosePlug(plugs, name) {
  const wanted = name ? plugs.filter((p) => p.name.toLowerCase() === name.toLowerCase()) : plugs;
  if (wanted.length === 1) return { ip: wanted[0].ip };
  if (!plugs.length) return { error: "Found no Shelly plug on this network. Add --ip with its address." };
  return {
    error:
      "Found more than one plug, or none with that name. Add --ip or --name:\n" +
      plugs.map((p) => `  ${p.ip}  ${p.name}  ${p.model}`).join("\n"),
  };
}

/** Wh under a list of {t, w} samples (trapezoids), between two times. */
export function energyWh(samples, fromMs, toMs) {
  const span = samples.filter((r) => r.t >= fromMs && r.t <= toMs);
  let wh = 0;
  for (let i = 1; i < span.length; i++) {
    wh += ((span[i].w + span[i - 1].w) / 2) * ((span[i].t - span[i - 1].t) / 3600000);
  }
  return wh;
}

export function median(values) {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Reads the plug every `intervalMs` until stop() is called. */
function startSampler(read, intervalMs, now) {
  const samples = [];
  let running = true;
  const done = (async () => {
    while (running) {
      const started = now();
      try {
        const r = await read();
        samples.push({ t: now(), w: r.watts });
      } catch {
        // A missed reading leaves a gap; the trapezoid spans it.
      }
      await new Promise((r) => setTimeout(r, Math.max(0, intervalMs - (now() - started))));
    }
  })();
  return {
    samples,
    async stop() {
      running = false;
      await done;
      return samples;
    },
  };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs one prompt `runs` times per model and measures each run at the wall.
 * Per model: one warm-up call loads the model, then the loaded idle draw is
 * measured, then each run is sampled from its start to `tailSec` after its
 * end (the power decay after a reply is real energy the request caused). The
 * net figure is the energy above that model's loaded idle. Whole computer at
 * the wall: GPU, CPU, memory, fans and power supply losses are all in it.
 */
export async function bench(opts, deps) {
  const {
    models,
    runs = 5,
    prompt = BENCH_PROMPT,
    idleSec = 60,
    tailSec = 5,
    cooldownSec = 15,
    intervalMs = 500,
  } = opts;
  const { read, chat, estimate, now = Date.now, onLine = () => {}, onRow = () => {} } = deps;
  const rows = [];
  for (const model of models) {
    onLine(`${model}: loading the model`);
    await chat(model, "Say OK.");
    await wait(cooldownSec * 1000);
    onLine(`${model}: measuring idle for ${idleSec} s, please leave the computer alone`);
    const idle = startSampler(read, intervalMs, now);
    await wait(idleSec * 1000);
    const idleSamples = await idle.stop();
    const idleW = idleSamples.length ? idleSamples.reduce((s, r) => s + r.w, 0) / idleSamples.length : 0;
    for (let run = 1; run <= runs; run++) {
      const sampler = startSampler(read, intervalMs, now);
      await wait(intervalMs);
      const t0 = now();
      const usage = await chat(model, prompt);
      const t1 = now();
      await wait(tailSec * 1000);
      const t2 = now();
      const samples = await sampler.stop();
      const hours = (t2 - t0) / 3600000;
      const total = energyWh(samples, t0, t2);
      const tail = energyWh(samples, t1, t2) - idleW * ((t2 - t1) / 3600000);
      const inWindow = samples.filter((r) => r.t >= t0 && r.t <= t2);
      const row = {
        time: new Date(t0).toISOString(),
        model,
        run,
        seconds: (t1 - t0) / 1000,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        idleW,
        avgW: hours > 0 ? total / hours : 0,
        peakW: inWindow.reduce((m, r) => Math.max(m, r.w), 0),
        netWh: total - idleW * hours,
        tailWh: tail,
        estimateWh: estimate({ model, ...usage }),
      };
      rows.push(row);
      onRow(row);
      onLine(
        `${model} run ${run}/${runs}: ${row.netWh.toFixed(3)} Wh measured above idle, ` +
          `${row.estimateWh.toFixed(3)} Wh AiEDs estimate, ${row.seconds.toFixed(1)} s`,
      );
      if (run < runs) await wait(cooldownSec * 1000);
    }
  }
  return rows;
}

export function benchRow(r) {
  const f = (n) => (Number.isFinite(n) ? Number(n.toFixed(4)) : "");
  return `${r.time},${r.model},${r.run},${f(r.seconds)},${r.inputTokens},${r.outputTokens},${f(r.idleW)},${f(r.avgW)},${f(r.peakW)},${f(r.netWh)},${f(r.tailWh)},${f(r.estimateWh)}\n`;
}

/** One line per model: median measured, its range, median estimate. */
export function benchSummary(rows) {
  const byModel = new Map();
  for (const r of rows) byModel.set(r.model, [...(byModel.get(r.model) ?? []), r]);
  return [...byModel].map(([model, rs]) => {
    const net = rs.map((r) => r.netWh);
    const est = median(rs.map((r) => r.estimateWh));
    const med = median(net);
    return (
      `${model}: ${med.toFixed(3)} Wh measured (median of ${rs.length}, ` +
      `${Math.min(...net).toFixed(3)} to ${Math.max(...net).toFixed(3)}), ` +
      `${est.toFixed(3)} Wh estimated, measured/estimate ${(med / est).toFixed(2)}`
    );
  });
}

export async function runPlug(argv, io) {
  const out = (s) => io.stdout.write(`${s}\n`);
  const err = (s) => io.stderr.write(`${s}\n`);
  const [cmd, ...rest] = argv;
  const a = parseArgs(rest);

  if (cmd === "find") {
    const plugs = await findPlugs();
    if (!plugs.length) out("No Shelly plug found on this network.");
    for (const p of plugs) out(`${p.ip}  ${p.name}  ${p.model}`);
    return 0;
  }

  if (cmd === "summary") {
    const file = a.in ?? "readings.csv";
    if (!existsSync(file)) {
      err(`No readings file at ${file}. Run aieds plug log first.`);
      return 1;
    }
    const s = summarize(
      parseCsv(readFileSync(file, "utf8")),
      a.from ? Date.parse(a.from) : -Infinity,
      a.to ? Date.parse(a.to) : Infinity,
    );
    out(`Readings: ${s.readings}`);
    out(`Energy: ${s.wh.toFixed(3)} Wh`);
    out(`Above idle (${s.idleW.toFixed(1)} W): ${s.aboveIdleWh.toFixed(3)} Wh`);
    out(`Peak: ${s.peakW.toFixed(1)} W`);
    return 0;
  }

  if (cmd === "bench") {
    if (!a.model) {
      err("Add --model with one or more Ollama model names, comma separated.");
      return 2;
    }
    let ip = a.ip;
    if (!ip) {
      out("Looking for the plug on your network...");
      const pick = choosePlug(await findPlugs(), a.name);
      if (pick.error) {
        err(pick.error);
        return 1;
      }
      ip = pick.ip;
      out(`Found it at ${ip}`);
    }
    const { callFromUsage, ollamaChat } = await import("./wrappers.mjs");
    const { disclose } = await import("./core.mjs");
    const host = a.host ?? (io.env ?? process.env).OLLAMA_HOST;
    const file = a.out ?? "bench.csv";
    if (!existsSync(file)) writeFileSync(file, BENCH_HEADER);
    const num = (v, d) => (v === undefined || !Number.isFinite(Number(v)) ? d : Number(v));
    const models = a.model.split(",").map((m) => m.trim()).filter(Boolean);
    const runs = num(a.runs, 5);
    out(`Bench: ${models.join(", ")}, ${runs} runs each, results in ${file}. Ctrl+C stops.`);
    const rows = await bench(
      {
        models,
        runs,
        prompt: a.prompt,
        idleSec: num(a.idle, 60),
        tailSec: num(a.tail, 5),
        cooldownSec: num(a.cooldown, 15),
      },
      {
        read: () => readPlug(ip),
        chat: async (model, prompt) => (await ollamaChat({ host, model, prompt })).usage,
        estimate: (u) => disclose([callFromUsage({ provider: "Ollama", ...u })]).energyWh,
        onLine: (line) => out(line),
        onRow: (r) => appendFileSync(file, benchRow(r)),
      },
    ).catch((e) => {
      err(e.message);
      return undefined;
    });
    if (!rows) return 1;
    for (const line of benchSummary(rows)) out(line);
    return 0;
  }

  if (cmd === "log") {
    let ip = a.ip;
    if (!ip) {
      out("Looking for the plug on your network...");
      const pick = choosePlug(await findPlugs(), a.name);
      if (pick.error) {
        err(pick.error);
        return 1;
      }
      ip = pick.ip;
      out(`Found it at ${ip}`);
    }
    const file = a.out ?? "readings.csv";
    const every = Number(a.every ?? 1000);
    if (!existsSync(file)) writeFileSync(file, HEADER);
    out(`Logging ${ip} to ${file} every ${every} ms. Ctrl+C stops.`);
    for (;;) {
      const started = Date.now();
      try {
        appendFileSync(file, toRow(new Date(), await readPlug(ip)));
      } catch (e) {
        err(`${new Date().toISOString()} skipped: ${e.message}`);
      }
      await new Promise((r) => setTimeout(r, Math.max(0, every - (Date.now() - started))));
    }
  }

  out(
    "usage: aieds plug find | plug log [--ip <address>] [--name <plug name>] [--out <file>] [--every <ms>] | " +
      "plug summary [--in <file>] [--from <time>] [--to <time>] | " +
      "plug bench --model <a,b> [--runs <n>] [--ip <address>] [--out <file>]",
  );
  return cmd === undefined ? 0 : 2;
}
