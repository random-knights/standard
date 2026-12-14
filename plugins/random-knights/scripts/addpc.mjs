// `aieds add-pc`: add this computer's AI numbers to your Random Knights
// account, with nothing but the npm command (`npx @randomknights/aieds add-pc`).
// No plugin, no hook and no sign-in on this computer.
//
//   1. It reads the coding agents' own session files on this computer (Claude
//      Code, Codex, Grok Build). Those files exist whatever hook a repository
//      runs, so a repo with its own local cost hook needs nothing special.
//   2. It builds the same per-response receipts the hook would (same ids, so
//      nothing is ever counted twice) and checks each against the allowlist.
//   3. It prints the totals and one receipt exactly as it would be sent, then
//      asks. --preview stops here with no network call and no file written.
//   4. If this computer is not connected yet, it shows a link and a code. You
//      press Approve on any device where you are signed in (your phone, your
//      main computer). Nothing is typed or signed in here.
//   5. It sends the receipts, then prints the one line that undoes it.
//
// Run it again any time: it only sends responses it has not sent before.

import { appendFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

import { parseSession } from "./core.mjs";
import { CONSENT_TEXT, ask, runConnect } from "./connect.mjs";
import { MAX_AGE_MS, receiptProblem, receiptsFromParsed } from "./receipts.mjs";
import { configDir, enqueue, ensureDir, loadConnection, readQueue, syncDisabled, writeAtomic } from "./store.mjs";
import { flushQueue } from "./syncclient.mjs";

/** A session file this large is not a transcript anyone should wait for. */
const MAX_FILE_BYTES = 256 * 1024 * 1024;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const HOSTS = ["claude", "codex", "grok"];
const TOOL_NAMES = { claude: "Claude Code", codex: "Codex", grok: "Grok Build" };

function listDir(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function homeOf(env, name, fallback) {
  const v = env[name];
  return typeof v === "string" && v.length > 0 ? v.replace(/^~(?=$|[\\/])/, homedir()) : join(homedir(), fallback);
}

/** The session files of the supported agents, newer than the server's age limit. */
export function sessionFiles(env = process.env, nowMs = Date.now()) {
  const files = [];
  const add = (path) => {
    try {
      const st = statSync(path);
      if (st.isFile() && st.size > 0 && st.size <= MAX_FILE_BYTES && st.mtimeMs >= nowMs - MAX_AGE_MS) {
        files.push({ path, mtimeMs: st.mtimeMs });
      }
    } catch {
      // unreadable: skip
    }
  };
  // Claude Code: <config>/projects/<project>/<session id>.jsonl (top level only,
  // the same file its Stop hook reads).
  const claudeProjects = join(homeOf(env, "CLAUDE_CONFIG_DIR", ".claude"), "projects");
  for (const p of listDir(claudeProjects)) {
    if (!p.isDirectory()) continue;
    for (const f of listDir(join(claudeProjects, p.name))) {
      if (f.isFile() && f.name.endsWith(".jsonl")) add(join(claudeProjects, p.name, f.name));
    }
  }
  // Codex: <home>/sessions/YYYY/MM/DD/rollout-*.jsonl
  const walk = (dir, depth) => {
    for (const e of listDir(dir)) {
      const full = join(dir, e.name);
      if (e.isDirectory() && depth < 3) walk(full, depth + 1);
      else if (e.isFile() && e.name.startsWith("rollout-") && e.name.endsWith(".jsonl")) add(full);
    }
  };
  walk(join(homeOf(env, "CODEX_HOME", ".codex"), "sessions"), 0);
  // Grok Build: <home>/sessions/<encoded cwd>/<session id>/updates.jsonl
  const grokSessions = join(homeOf(env, "GROK_HOME", ".grok"), "sessions");
  for (const c of listDir(grokSessions)) {
    if (!c.isDirectory()) continue;
    for (const s of listDir(join(grokSessions, c.name))) {
      if (s.isDirectory()) add(join(grokSessions, c.name, s.name, "updates.jsonl"));
    }
  }
  return files;
}

/** The same session id the Stop hook uses, so a receipt keeps the same rid. */
function sessionIdFromPath(path) {
  const name = basename(path);
  if (name === "updates.jsonl") return basename(dirname(path));
  const m = name.match(UUID);
  return m ? m[0] : name.replace(/\.[^.]+$/, "");
}

/** Every receipt on this computer that the server would accept, oldest first. */
export function collectEntries(env = process.env, nowMs = Date.now()) {
  const byRid = new Map();
  let unreadable = 0;
  for (const f of sessionFiles(env, nowMs)) {
    let parsed;
    try {
      parsed = parseSession(readFileSync(f.path, "utf8"));
    } catch {
      unreadable += 1;
      continue;
    }
    if (!HOSTS.includes(parsed.host) || parsed.calls.length === 0) continue;
    const entries = receiptsFromParsed(
      parsed,
      { host: parsed.host, sessionId: sessionIdFromPath(f.path), tsMs: f.mtimeMs, useRecordTime: true },
      { all: true },
    );
    for (const e of entries) {
      if (receiptProblem(e.receipt, nowMs) === null) byRid.set(e.receipt.rid, e);
    }
  }
  const entries = [...byRid.values()].sort((a, b) => a.receipt.tsUtc.localeCompare(b.receipt.tsUtc));
  return { entries, unreadable };
}

// -- What this computer already sent ------------------------------------------------

function sentPath(env) {
  return join(configDir(env), "added-pc.txt");
}

/** The rids this command sent for the connected device. Another device's list does not count. */
function loadSent(env, deviceId) {
  try {
    const lines = readFileSync(sentPath(env), "utf8").split(/\r?\n/);
    if (lines[0] !== `device ${deviceId}`) return new Set();
    return new Set(lines.slice(1).filter((l) => /^[0-9a-f]{32}$/.test(l)));
  } catch {
    return new Set();
  }
}

function recordSent(env, deviceId, rids) {
  if (rids.length === 0) return;
  const file = sentPath(env);
  let head = "";
  try {
    head = readFileSync(file, "utf8").split(/\r?\n/, 1)[0];
  } catch {
    // none yet
  }
  if (head !== `device ${deviceId}`) {
    ensureDir(configDir(env));
    writeAtomic(file, `device ${deviceId}\n`, 0o600);
  }
  appendFileSync(file, rids.map((r) => `${r}\n`).join(""), { mode: 0o600 });
}

// -- The preview ----------------------------------------------------------------------

const fmt = (n, places = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: places, minimumFractionDigits: places });

export function summary(entries) {
  const t = { count: entries.length, tokensIn: 0, tokensOut: 0, energyWh: 0, carbonG: 0, waterMl: 0, first: "", last: "" };
  const tools = new Map();
  const models = new Map();
  for (const { host, receipt: r } of entries) {
    t.tokensIn += r.tokensIn;
    t.tokensOut += r.tokensOut;
    t.energyWh += r.energyWh;
    t.carbonG += r.carbonG;
    t.waterMl += r.waterMl ?? 0;
    tools.set(host, (tools.get(host) ?? 0) + 1);
    models.set(r.model, (models.get(r.model) ?? 0) + 1);
  }
  if (entries.length > 0) {
    t.first = entries[0].receipt.tsUtc.slice(0, 10);
    t.last = entries[entries.length - 1].receipt.tsUtc.slice(0, 10);
  }
  return { ...t, tools, models };
}

function printPreview(out, entries, already) {
  const s = summary(entries);
  out(`Found ${fmt(s.count)} AI response(s) on this computer that are not in your account yet, ${s.first} to ${s.last}.`);
  if (already > 0) out(`(${fmt(already)} more were already sent from here before. They are skipped.)`);
  out(`  Tokens in:  ${fmt(s.tokensIn)}`);
  out(`  Tokens out: ${fmt(s.tokensOut)}`);
  out(`  Energy:     ${fmt(s.energyWh, 1)} Wh`);
  out(`  Carbon:     ${fmt(s.carbonG, 1)} g CO2e`);
  out(`  Water:      ${fmt(s.waterMl, 0)} ml`);
  out(`  Tools:      ${[...s.tools].map(([h, n]) => `${TOOL_NAMES[h] ?? h} ${fmt(n)}`).join(", ")}`);
  const top = [...s.models].sort((a, b) => b[1] - a[1]).slice(0, 5);
  out(`  Models:     ${top.map(([m, n]) => `${m} ${fmt(n)}`).join(", ")}${s.models.size > 5 ? `, and ${s.models.size - 5} more` : ""}`);
  out("");
  out("Each response is sent as one line like this, and nothing else:");
  out(`  ${JSON.stringify(entries[entries.length - 1].receipt)}`);
  out("No prompts, no replies, no file, folder, project or repo names, no user name and no computer name.");
}

// -- The command ------------------------------------------------------------------------

function argValue(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
}

/** Sends `entries` in chunks the queue can hold. Returns { sent, duplicates, left }. */
async function sendAll(entries, io, env, deviceId) {
  const conn = loadConnection(env);
  const max = conn?.queueMax ?? 2000;
  let sent = 0;
  let duplicates = 0;
  let i = 0;
  while (i < entries.length) {
    const room = Math.max(100, max - readQueue(env).length);
    const chunk = entries.slice(i, i + room);
    enqueue(chunk, conn, env);
    const r = await flushQueue({ env, fetchImpl: io.fetchImpl, budgetMs: 60_000, force: true });
    sent += r.sent;
    duplicates += r.duplicates;
    const still = new Set(readQueue(env).map((e) => e.receipt.rid));
    const done = chunk.map((e) => e.receipt.rid).filter((rid) => !still.has(rid));
    recordSent(env, deviceId, done);
    if (done.length < chunk.length) {
      // The server asked to wait, or it could not be reached. What is left
      // stays queued here; nothing is lost.
      return { sent, duplicates, left: entries.length - i - done.length, state: r.state };
    }
    i += chunk.length;
  }
  return { sent, duplicates, left: 0, state: "done" };
}

export async function runAddPc(args, io) {
  const out = (s) => io.stdout.write(`${s}\n`);
  const env = io.env ?? process.env;
  const nowMs = io.nowMs ?? Date.now();

  if (syncDisabled(env)) {
    out("AIEDS_SYNC is off, so nothing will be sent. Unset it to add this computer.");
    return 1;
  }

  out("Reading this computer's AI session files (Claude Code, Codex, Grok Build). Nothing leaves it yet.");
  const { entries: all, unreadable } = collectEntries(env, nowMs);
  const conn = loadConnection(env);
  const sentBefore = conn ? loadSent(env, conn.deviceId) : new Set();
  const entries = all.filter((e) => !sentBefore.has(e.receipt.rid));
  if (unreadable > 0) out(`${unreadable} session file(s) could not be read and were skipped.`);
  if (entries.length === 0) {
    out(
      all.length > 0
        ? "Everything on this computer is already in your account. Nothing to send."
        : "No AI sessions from the last 400 days were found on this computer. Nothing to send.",
    );
    return 0;
  }
  out("");
  printPreview(out, entries, all.length - entries.length);
  out("");

  if (args.includes("--preview")) {
    out("Preview only. Nothing was sent and nothing was saved.");
    return 0;
  }

  if (conn === undefined) {
    // SYNC-SPEC 8.1: the consent text comes before any link or network call.
    out(CONSENT_TEXT);
    out("");
  }
  if (!args.includes("--yes")) {
    if (!io.isTTY) {
      out("Nothing was sent. To send these, run the same command with --yes.");
      return 0;
    }
    const answer = await ask(`Send these ${fmt(entries.length)} response(s) to your Random Knights account? (yes or no) `, io);
    if (!/^\s*y(es)?\s*$/i.test(answer)) {
      out("Nothing was sent.");
      return 0;
    }
  }

  if (conn === undefined) {
    // The same sign-in as `aieds connect`: a link and a code, approved on any
    // device where you are signed in. The consent text was printed above.
    const connectArgs = ["--start"];
    const label = argValue(args, "--label");
    if (label !== undefined) connectArgs.push("--label", label);
    const endpoint = argValue(args, "--endpoint");
    if (endpoint !== undefined) connectArgs.push("--endpoint", endpoint);
    if (args.includes("--open")) connectArgs.push("--open");
    const quiet = { ...io, stdout: { write: (s) => (/aieds connect --finish/.test(s) ? true : io.stdout.write(s)) } };
    const started = await runConnect(connectArgs, quiet);
    if (started !== 0) return started;
    out("You can press Approve on your phone or any computer where you are signed in. Nothing needs signing in here.");
    // This computer may have no hook, so "after each response" would not be true here.
    const finishIo = { ...io, stdout: { write: (s) => (/after each response/.test(s) ? true : io.stdout.write(s)) } };
    const finished = await runConnect(["--finish"], finishIo);
    if (finished !== 0) {
      out("Nothing was sent.");
      return finished;
    }
  }

  const deviceId = loadConnection(env)?.deviceId ?? "";
  const r = await sendAll(entries, io, env, deviceId);
  out("");
  if (r.left === 0) {
    out(`Done. Sent ${fmt(r.sent)} response(s)${r.duplicates > 0 ? `, ${fmt(r.duplicates)} were already in your account` : ""}.`);
  } else {
    out(`Sent ${fmt(r.sent)} so far. The server asked to wait (${r.state}), so ${fmt(r.left)} are saved here and go out next time.`);
    out("Send the rest later with: npx @randomknights/aieds add-pc --yes");
  }
  out("To add newer responses later, run the same command again. It only sends what is new.");
  out("To undo: npx @randomknights/aieds disconnect   (stops this computer; delete what was sent on randomknights.ai/reports)");
  return r.left === 0 ? 0 : 1;
}
