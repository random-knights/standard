// `aieds plug`: measured wall power for one computer, from a Shelly Gen2+ smart
// plug (for example the Shelly Plug US Gen4) on the same home network.
//
//   aieds plug find                          lists the Shelly plugs it can see
//   aieds plug log [--ip <a>] [--name <n>]   saves one reading a second to a CSV
//   aieds plug summary [--from <t>] [--to <t>]
//                                            energy between two times, and the
//                                            part above idle, for one AI run
//
// It reads the plug's local RPC (`/rpc/Switch.GetStatus?id=0`) and nothing else.
// No cloud, no account, no sign-in. The readings stay in the CSV on this
// computer; nothing is sent. Compare the summary of a run with the receipt that
// `aieds receipt` prints for the same run: one is measured at the wall, the
// other is the AiEDs estimate.

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";

const HEADER = "time_utc,watts,volts,amps,total_wh\n";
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
      "plug summary [--in <file>] [--from <time>] [--to <time>]",
  );
  return cmd === undefined ? 0 : 2;
}
