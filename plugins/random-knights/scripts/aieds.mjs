#!/usr/bin/env node
// The `aieds` command. The same file is the plugin's hook script and, staged
// into the npm package @randomknights/aieds, its `aieds` bin.
//
//   aieds hook [claude|codex|grok|copilot]
//                                   What a host's hook calls. Reads the hook input
//                                   on stdin, prints the receipt where the host
//                                   shows it, queues it for sync if connected.
//   aieds connect | disconnect | status | flush
//                                   The optional receipts sync (off until `connect`).
//   aieds contribute on|off|status|preview|submit|delete
//                                   The optional community totals (off until `contribute on`).
//   aieds install claude|codex|copilot [--yes]
//   aieds receipt [--session <id> | --transcript <file> | --last grok]
//                 [--format rk-receipts] [--sync]
//   aieds explain [--session <id> | --transcript <file> | --last grok]
//                                   Formulas and coefficient sources; with a session,
//                                   also that receipt unrounded, with the water range.
//   aieds account [reset]           The local account total on this computer; reset
//                                   starts it again from zero.
//   receipt, explain and account take --json: one JSON object of unrounded
//   numbers on stdout, no color and no prose.
//
// For tools with no hook mechanism:
//   aieds ollama --model <m> [--host <url>] [--num-ctx <n>] [--stream] [--no-text] <prompt>
//   aieds chat-completion [<file>|-] [--provider <label>]
//   aieds usage --provider <label> --model <m> --input <n> --output <n> [--cached <n>]
//
// The hook mode has one hard rule: it never blocks and never crashes the host.
// Every failure path, including a failure to load the modules below, ends in
// exit code 0 with no output.
//
// NETWORK AND FILES. Until the user runs `aieds connect`, this tool makes no
// network call except the one the user asks for (`ollama` talks to the Ollama
// server the user names). It writes one file of its own, the local account
// total (account-total.json in the user config folder: numbers and hashed
// session keys, never sent anywhere), and no other file unless the user sets
// AIEDS_RECEIPT_LOG (the Copilot CLI reader also keeps a small file of read
// marks, numbers only). After `connect`, and only then, each receipt's
// allowlisted numbers go to the user's own account. After `aieds contribute on`,
// and only then, one small summary per day goes to the community totals. Each
// has its own consent and token file. See README, "Network and privacy".

import { appendFileSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      resolve("");
      return;
    }
    const chunks = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    };
    process.stdin.on("data", (c) => chunks.push(c));
    process.stdin.on("end", finish);
    process.stdin.on("error", finish);
    // A hook always closes stdin. This only guards a stray manual run.
    setTimeout(finish, 3000).unref();
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalize(s) {
  return String(s).replace(/\s+/g, " ").trim();
}

/**
 * True when the session file already holds the model call this Stop belongs
 * to. Each host names the turn differently, so each gets its own check:
 *
 *   Claude Code  the last assistant text equals last_assistant_message
 *   Codex        a token_count record exists for the hook's turn_id
 *   Grok Build   a turn_completed record exists for the hook's promptId
 *
 * A host whose input names no turn is treated as settled.
 */
function isSettled(parsed, input) {
  if (parsed.host === "unknown") return true;
  if (parsed.host === "codex") {
    const id = input.turn_id ?? input.turnId;
    return typeof id !== "string" || parsed.calls.some((c) => c.turnId === id);
  }
  if (parsed.host === "grok") {
    const id = input.promptId ?? input.prompt_id;
    return (
      typeof id !== "string" ||
      parsed.calls.some((c) => c.id.startsWith(`${id}:`))
    );
  }
  const last = input.last_assistant_message ?? input.lastAssistantMessage;
  if (typeof last !== "string" || normalize(last).length === 0) return true;
  return normalize(parsed.lastAssistantText) === normalize(last);
}

/**
 * The session file can lag the live conversation at Stop time (Claude Code's
 * hooks reference says so). Wait briefly until it holds this turn, so the
 * receipt includes the last model call. Bounded: it gives up quietly and uses
 * what is there.
 */
async function readSettledTranscript(core, path, input) {
  let parsed = core.readTranscript(path);
  for (let i = 0; i < 20; i += 1) {
    if (isSettled(parsed, input)) return parsed;
    await sleep(100);
    parsed = core.readTranscript(path);
  }
  return parsed;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * The session id a host's own hook reports, recovered from the session file's
 * path, so a receipt built from a hook and the same one built later from the
 * file get the SAME rid (and sync counts them once).
 */
export function sessionIdFromPath(path) {
  const name = basename(String(path));
  if (name === "updates.jsonl") return basename(dirname(String(path)));
  const m = name.match(UUID);
  if (m) return m[0];
  return name.replace(/\.[^.]+$/, "");
}

function hostOf(parsed) {
  return ["claude", "codex", "grok"].includes(parsed.host) ? parsed.host : "other";
}

/**
 * Community contribution (off unless `aieds contribute on` stored a token). Queues
 * the allowlisted numbers of these responses on this computer, then makes the
 * daily send if one is due. Silent, bounded, never throws into the host.
 */
async function contributeQueueAndSend(entries, env) {
  try {
    const c = await import("./contributeflow.mjs");
    if (!c.contributeActive(env) || entries.length === 0) return;
    c.queueEntries(entries, { env });
    await c.maybeSubmitDaily({ env });
  } catch {
    // contributing never breaks a host
  }
}

async function contributeIsOn(env) {
  try {
    const c = await import("./contributeflow.mjs");
    return c.contributeActive(env);
  } catch {
    return false;
  }
}

/** Lazy imports, so the hook path loads only what it needs. */
async function loadSync() {
  const [receipts, flow] = await Promise.all([import("./receipts.mjs"), import("./syncflow.mjs")]);
  return { receipts, flow };
}

/** True when AIEDS_SYNC switches the receipts sync off. Never throws. */
async function syncSwitchedOff(env) {
  try {
    const store = await import("./store.mjs");
    return store.syncDisabled(env);
  } catch {
    return true;
  }
}

/** True when the local account file exists. Never throws. */
async function accountFileExists(env) {
  try {
    const store = await import("./store.mjs");
    const { existsSync } = await import("node:fs");
    return existsSync(store.accountPath(env));
  } catch {
    return false;
  }
}

/**
 * The account total with this session in it: { counted, sessions, since, linked }.
 * With write, the session's total is recorded in the local account file (see
 * store.mjs); without, it is only merged in memory for display, so `receipt`
 * and `explain` on any file never change the stored total. Never throws:
 * undefined means no account line.
 */
async function accountFor(parsed, receipt, sessionId, env, { write }) {
  try {
    const store = await import("./store.mjs");
    const key = store.accountKey(hostOf(parsed), sessionId);
    const counted = receipt.session.counted;
    let account;
    try {
      account = write
        ? store.recordSession(key, counted, env)
        : store.withSession(store.loadAccount(env), key, counted);
    } catch {
      // An unwritable config folder still gets a receipt: the line shows the
      // stored total with this session merged in.
      account = store.withSession(store.loadAccount(env), key, counted);
    }
    return { ...store.accountTotal(account), linked: store.loadConnection(env) !== undefined };
  } catch {
    return undefined;
  }
}

/**
 * --json: prints the ONE object `build` returns, then a newline, and nothing
 * else on stdout: no color, no prose. A sentence the command would have
 * printed becomes { "error": "..." }, and the exit code is the one the command
 * gives without --json (`build` sets it). An unexpected failure is an error
 * object too, with exit code 1, as it is without --json.
 */
async function printJson(build) {
  let out;
  try {
    out = await build();
  } catch (e) {
    out = { error: String(e && e.message ? e.message : e) };
    process.exitCode = 1;
  }
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

const SUBJECT_NAMES = { claude: "Claude Code", codex: "Codex CLI", grok: "Grok Build" };

/**
 * The session as an AiEDs disclosure record (spec/aieds.schema.json), for
 * `aieds receipt --json`. The id carries a hash of the session id, never the
 * id itself. Undefined when the session file has no times, because a record
 * must state the window it covers.
 */
async function sessionRecord(core, parsed, receipt, sessionId) {
  const window = core.windowOfCalls(parsed.calls);
  if (window === undefined) return undefined;
  const [receipts, client] = await Promise.all([import("./receipts.mjs"), import("./syncclient.mjs")]);
  const host = hostOf(parsed);
  return core.schemaRecordFor(receipt.session, {
    id: `aieds:${host}:session:${receipts.shortHash(`${host}:${sessionId}`)}`,
    subject: { kind: "agent", name: SUBJECT_NAMES[host] ?? "AI coding session" },
    scope: "inference",
    window,
    source: `${client.CLIENT_NAME} ${client.CLIENT_VERSION}`,
  });
}

/** `aieds account --json` and `aieds account reset --json`. */
async function accountJsonObject(sub, env) {
  const store = await import("./store.mjs");
  const core = await import("./core.mjs");
  if (sub === "reset") {
    return { reset: true, sessionsBefore: store.resetAccount(env) };
  }
  if (sub !== undefined && sub !== "show") {
    process.exitCode = 2;
    return { error: "usage: aieds account [show | reset] [--json]" };
  }
  const t = store.accountTotal(store.loadAccount(env));
  return core.accountReportJson(
    { ...t, linked: store.loadConnection(env) !== undefined },
    store.accountPath(env),
  );
}

/** `aieds account` and `aieds account reset`. Local only: no network, ever. */
async function runAccount(args, env = process.env) {
  const sub = args.find((a) => !a.startsWith("--"));
  if (args.includes("--json")) {
    await printJson(() => accountJsonObject(sub, env));
    return;
  }
  const store = await import("./store.mjs");
  const core = await import("./core.mjs");
  if (sub === "reset") {
    try {
      const n = store.resetAccount(env);
      console.log(
        `The account total on this computer starts again from zero (it had ${n} ${n === 1 ? "session" : "sessions"}). ` +
          "A session still running counts only what it uses from now on.",
      );
    } catch (e) {
      console.error(String(e && e.message ? e.message : e));
      process.exitCode = 1;
    }
    return;
  }
  if (sub !== undefined && sub !== "show") {
    console.error("usage: aieds account [show | reset]");
    process.exitCode = 2;
    return;
  }
  const t = store.accountTotal(store.loadAccount(env));
  const account = { ...t, linked: store.loadConnection(env) !== undefined };
  console.log(
    core.formatAccount(
      account,
      { sessions: t.sessions, since: t.since, file: store.accountPath(env) },
      terminalColor(core, env),
    ),
  );
}

/**
 * Color for a command the user ran themself. It follows the terminal the
 * receipt is printed to, so a pipe or a file gets plain text. Hooks never use
 * this: see core.hookColorMode.
 */
function terminalColor(core, env) {
  return core.colorMode(env, Boolean(process.stdout.isTTY));
}

function appendLog(core, receiptsMod, entries, receipt, sessionId, env) {
  const logPath = env.AIEDS_RECEIPT_LOG;
  if (typeof logPath !== "string" || logPath.length === 0) return;
  try {
    const rk = String(env.AIEDS_RECEIPT_LOG_FORMAT ?? "").trim().toLowerCase() === "rk-receipts";
    const text = rk
      ? entries.map((e) => receiptsMod.receiptLogLine(e.receipt)).join("\n")
      : core.logLine(sessionId, receipt);
    if (text.length > 0) appendFileSync(core.expandHome(logPath), `${text}\n`);
  } catch {
    // The log is a convenience. A failure here must not surface.
  }
}

async function runHook(hostArg, env = process.env) {
  const core = await import("./core.mjs");
  if (!core.receiptsEnabled(env)) return;
  const raw = await readStdin();
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return;
  }
  if (input === null || typeof input !== "object") return;

  if (hostArg === "copilot") {
    await runCopilotHook(core, input, env);
    return;
  }

  // Claude Code and Codex send transcript_path. Grok Build sends both spellings.
  const transcriptPath = input.transcript_path ?? input.transcriptPath;
  if (typeof transcriptPath !== "string") return;
  // Grok also fires Stop once more at session end, with reason "shutdown" or
  // "channel_closed". That is not a response, so it gets no receipt.
  if (typeof input.reason === "string" && input.reason !== "end_turn") return;

  const parsed = await readSettledTranscript(core, transcriptPath, input);
  if (parsed.calls.length === 0) return;
  // Codex and Grok name the turn in the hook input. If the session file still
  // lacks that turn after the bounded wait, the newest record in it belongs to
  // an earlier response, and a receipt labeled "this response" would be wrong.
  // Say nothing rather than mislabel.
  if (
    (parsed.host === "codex" || parsed.host === "grok") &&
    !isSettled(parsed, input)
  ) {
    return;
  }

  const receipt = core.receiptFor(parsed);
  const sessionId = input.session_id ?? input.sessionId ?? sessionIdFromPath(transcriptPath);
  // The local account total is updated before the receipt is printed, so the
  // account line already includes this response.
  const hadAccount = await accountFileExists(env);
  const account = await accountFor(parsed, receipt, sessionId, env, { write: true });
  let message = core.formatReceipt(receipt, account, core.hookColorMode(env, hostOf(parsed)));
  // The first receipt on this computer (the account file did not exist and now
  // does) says once how to connect. No extra file: the account file is the mark.
  if (!hadAccount && account !== undefined && !account.linked && !(await syncSwitchedOff(env)) && (await accountFileExists(env))) {
    message += `\n${core.connectHint(hostOf(parsed))}`;
  }
  process.stdout.write(JSON.stringify({ systemMessage: message }) + "\n");

  // After the receipt is out: the optional log and the optional sync. Both are
  // best effort and bounded; neither can change what the host already showed.
  const wantsLog = typeof env.AIEDS_RECEIPT_LOG === "string" && env.AIEDS_RECEIPT_LOG.length > 0;
  try {
    const { receipts, flow } = await loadSync();
    const active = flow.syncActive(env);
    const contributing = await contributeIsOn(env);
    let entries = [];
    if (wantsLog || active || contributing) {
      entries = receipts.receiptsFromParsed(parsed, {
        host: hostOf(parsed),
        sessionId,
        tsMs: Date.now(),
      });
    }
    if (wantsLog) appendLog(core, receipts, entries, receipt, sessionId, env);
    if (active) await flow.queueAndFlush(entries, { env });
    if (contributing) await contributeQueueAndSend(entries, env);
  } catch {
    // never into the host
  }
}

/**
 * Copilot CLI agentStop. The payload names the session's event file
 * (transcriptPath). Only the usage records appended since the last turn are
 * read, as numbers; see hosts/copilot.mjs for exactly what is and is not read.
 */
async function runCopilotHook(core, input, env) {
  const copilot = await import("./hosts/copilot.mjs");
  const sessionId = input.sessionId ?? input.session_id;
  if (!copilot.isSafeCopilotSessionId(sessionId)) return;
  const path = input.transcriptPath ?? input.transcript_path ?? copilot.copilotEventsPath(sessionId, env);
  if (!copilot.isCopilotEventsPath(path)) return;

  const { receipts, flow } = await loadSync();
  const store = await import("./store.mjs");
  const key = receipts.shortHash(sessionId);
  const marks = store.loadMarks(env);
  const read = copilot.readCopilotUsage(path, marks[key]?.pos ?? 0);
  marks[key] = { pos: read.nextPos, seenAtMs: Date.now() };
  try {
    store.saveMarks(marks, env);
  } catch {
    // Without the read-position file the next turn may re-read; rids keep that safe.
  }
  if (read.calls.length === 0) return;

  const first = read.calls[0].id;
  const last = read.calls[read.calls.length - 1].id;
  const tsMs = receipts.tsOfCalls(read.calls, Date.now());
  const entries = receipts.receiptsFromCalls(read.calls, {
    host: "copilot",
    sessionId,
    turnKey: `${first}..${last}`,
    tsMs,
  });

  process.stdout.write(
    `${core.formatResponseReceipt(core.disclose(read.calls), core.hookColorMode(env, "copilot"))}\n`,
  );

  const wantsLog = typeof env.AIEDS_RECEIPT_LOG === "string" && env.AIEDS_RECEIPT_LOG.length > 0;
  try {
    if (wantsLog) appendLog(core, receipts, entries, undefined, sessionId, env);
    if (flow.syncActive(env)) await flow.queueAndFlush(entries, { env });
    await contributeQueueAndSend(entries, env);
  } catch {
    // never into the host
  }
}

function argValue(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
}

/**
 * Finds and parses the transcript the flags name. Prints the reason and returns
 * undefined when there is none, so `receipt` and `explain` answer the same way.
 */
async function resolveTranscript(args, core, say = console.log) {
  const hosts = await import("./hosts.mjs");
  let path = argValue(args, "--transcript");
  const last = argValue(args, "--last");
  if (path === undefined && last !== undefined) {
    if (last !== "grok") {
      say("--last supports grok today (the newest Grok Build session). For other tools use --session or --transcript.");
      return;
    }
    path = hosts.findNewestGrokSession(process.env);
    if (path === undefined) {
      say("No Grok Build session was found under GROK_HOME or ~/.grok/sessions, so no receipt can be built.");
      return;
    }
  }
  if (path === undefined) {
    const session = argValue(args, "--session");
    if (!core.isSafeSessionId(session)) {
      say(
        "No session id was provided, so no receipt can be built. " +
          "Run /random-knights:aieds inside a Claude Code session, or pass --transcript <file> or --last grok.",
      );
      return;
    }
    path = core.findTranscript(session);
    if (path === undefined) {
      path = hosts.findHostSession(session);
    }
    if (path === undefined) {
      say(
        "No transcript was found for this session yet, so no receipt can be built. " +
          "Receipts start after the first response.",
      );
      return;
    }
  }
  let parsed;
  try {
    parsed = core.readTranscript(path);
  } catch {
    say("The transcript could not be read, so no receipt can be built.");
    return;
  }
  if (parsed.calls.length === 0) {
    say("The transcript has no model calls yet, so there is nothing to total.");
    return;
  }
  return { parsed, path };
}

/**
 * `aieds receipt --json`: the response, the session and the account total as
 * one object of unrounded numbers. --format is not applied (the object is the
 * output); --sync still queues and reports on stderr.
 */
async function receiptJsonObject(args, env) {
  const core = await import("./core.mjs");
  let reason = "";
  const found = await resolveTranscript(args, core, (text) => {
    reason = text;
  });
  if (found === undefined) return { error: reason };
  const { parsed, path } = found;
  const receipt = core.receiptFor(parsed);
  const sessionId = sessionIdFromPath(path);
  const account = await accountFor(parsed, receipt, sessionId, env, { write: false });
  const record = await sessionRecord(core, parsed, receipt, sessionId);
  if (args.includes("--sync")) {
    const { receipts, flow } = await loadSync();
    if (!flow.syncActive(env)) {
      console.error("Not connected, so nothing was queued. Run `aieds connect` first.");
    } else {
      const entries = receipts.receiptsFromParsed(
        parsed,
        { host: hostOf(parsed), sessionId, tsMs: Date.now(), useRecordTime: true },
        { all: true },
      );
      const r = await flow.queueAndFlush(entries, { env, budgetMs: 15_000 });
      console.error(`Queued ${r.queued} receipt(s) (${r.invalid} failed the local check). Sync: ${r.flush?.state ?? "n/a"}.`);
    }
  }
  return core.receiptJson(receipt, account, { host: hostOf(parsed), record });
}

/** `aieds explain --json`: the formulas and sources as data, plus the named session's figures. */
async function explainJsonObject(args, env) {
  const core = await import("./core.mjs");
  const named =
    argValue(args, "--session") !== undefined ||
    argValue(args, "--transcript") !== undefined ||
    argValue(args, "--last") !== undefined;
  let receipt;
  let account;
  if (named) {
    // As without --json: a session that cannot be found leaves the formulas alone.
    const found = await resolveTranscript(args, core, () => {});
    if (found !== undefined) {
      receipt = core.receiptFor(found.parsed);
      account = await accountFor(found.parsed, receipt, sessionIdFromPath(found.path), env, { write: false });
    }
  }
  return core.explanationJson(receipt, account);
}

async function runReceipt(args, env = process.env) {
  if (args.includes("--json")) {
    await printJson(() => receiptJsonObject(args, env));
    return;
  }
  const core = await import("./core.mjs");
  const found = await resolveTranscript(args, core);
  if (found === undefined) return;
  const { parsed, path } = found;

  const format = argValue(args, "--format");
  const wantsSync = args.includes("--sync");
  if (format === "rk-receipts" || wantsSync) {
    const { receipts, flow } = await loadSync();
    const entries = receipts.receiptsFromParsed(
      parsed,
      { host: hostOf(parsed), sessionId: sessionIdFromPath(path), tsMs: Date.now(), useRecordTime: true },
      { all: true },
    );
    if (format === "rk-receipts") {
      for (const e of entries) console.log(receipts.receiptLogLine(e.receipt));
    } else {
      console.log(await receiptText(core, parsed, path, env));
    }
    if (wantsSync) {
      if (!flow.syncActive(env)) {
        console.error("Not connected, so nothing was queued. Run `aieds connect` first.");
      } else {
        const r = await flow.queueAndFlush(entries, { env, budgetMs: 15_000 });
        console.error(`Queued ${r.queued} receipt(s) (${r.invalid} failed the local check). Sync: ${r.flush?.state ?? "n/a"}.`);
      }
    }
    return;
  }
  console.log(await receiptText(core, parsed, path, env));
}

/** The receipt for a session file on demand. Shows the account total, never changes it. */
async function receiptText(core, parsed, path, env) {
  const receipt = core.receiptFor(parsed);
  const account = await accountFor(parsed, receipt, sessionIdFromPath(path), env, { write: false });
  return core.formatReceipt(receipt, account, terminalColor(core, env));
}

function intArg(args, flag) {
  const v = argValue(args, flag);
  if (v === undefined) return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : NaN;
}

async function readAll(stream) {
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

/** Queues one wrapper response for sync when connected. Silent and bounded. */
async function syncWrapperCall(host, call, env) {
  try {
    const { flow } = await loadSync();
    const entries = flow.wrapperEntries({ host, call });
    if (flow.syncActive(env)) await flow.queueAndFlush(entries, { env, budgetMs: 4000 });
    await contributeQueueAndSend(entries, env);
  } catch {
    // sync never breaks a command
  }
}

async function runOllama(args, env = process.env) {
  const wrappers = await import("./wrappers.mjs");
  const model = argValue(args, "--model") ?? env.OLLAMA_MODEL;
  const host = argValue(args, "--host") ?? env.OLLAMA_HOST;
  const numCtx = intArg(args, "--num-ctx");
  const noText = args.includes("--no-text");
  const stream = args.includes("--stream");
  // The prompt is everything that is not a flag or a flag's value.
  const valued = new Set(["--model", "--host", "--num-ctx"]);
  const words = [];
  for (let i = 0; i < args.length; i += 1) {
    if (valued.has(args[i])) {
      i += 1;
    } else if (!args[i].startsWith("--")) {
      words.push(args[i]);
    }
  }
  let prompt = words.join(" ");
  if (prompt === "-" || (prompt.length === 0 && !process.stdin.isTTY)) {
    prompt = (await readAll(process.stdin)).trim();
  }
  if (typeof model !== "string" || model.length === 0 || prompt.length === 0) {
    console.error(
      "usage: aieds ollama --model <name> [--host <url>] [--num-ctx <n>] [--stream] [--no-text] <prompt>",
    );
    process.exitCode = 2;
    return;
  }
  if (Number.isNaN(numCtx)) {
    console.error("--num-ctx must be a whole number");
    process.exitCode = 2;
    return;
  }
  try {
    const onText = stream && !noText ? (piece) => process.stdout.write(piece) : undefined;
    const color = terminalColor(await import("./core.mjs"), env);
    const r = await wrappers.ollamaChat({ host, model, prompt, numCtx, stream, onText, color });
    if (stream) {
      if (!noText) process.stdout.write("\n\n");
    } else if (!noText) {
      console.log(`${r.text}\n`);
    }
    console.log(r.receipt);
    await syncWrapperCall("ollama", wrappers.callFromUsage(r.usage), env);
  } catch (e) {
    console.error(String(e && e.message ? e.message : e));
    process.exitCode = 1;
  }
}

async function runChatCompletion(args, env = process.env) {
  const wrappers = await import("./wrappers.mjs");
  const provider = argValue(args, "--provider") ?? "OpenAI-compatible";
  const positional = args.filter(
    (a, i) => !a.startsWith("--") && args[i - 1] !== "--provider",
  );
  const source = positional[0] ?? "-";
  let text;
  try {
    text = source === "-" ? await readAll(process.stdin) : readFileSync(source, "utf8");
  } catch {
    console.error("The response could not be read.");
    process.exitCode = 1;
    return;
  }
  // A whole JSON response, or a streamed one (server-sent events or
  // newline-delimited JSON): the last chunk that carries counters wins.
  const usage = wrappers.usageFromStream(text);
  if (usage === undefined) {
    console.error(
      "The response has no usage block with prompt and completion token counts, so no receipt can be built. " +
        "For a streamed OpenAI-compatible response, ask for stream_options.include_usage.",
    );
    process.exitCode = 1;
    return;
  }
  const color = terminalColor(await import("./core.mjs"), env);
  console.log(wrappers.receiptTextFromUsage({ provider, ...usage }, color));
  await syncWrapperCall("other", wrappers.callFromUsage({ provider, ...usage }), env);
}

async function runUsage(args, env = process.env) {
  const wrappers = await import("./wrappers.mjs");
  const provider = argValue(args, "--provider") ?? "Other";
  const model = argValue(args, "--model");
  const input = intArg(args, "--input");
  const output = intArg(args, "--output");
  const cached = intArg(args, "--cached") ?? 0;
  if (
    typeof model !== "string" ||
    input === undefined ||
    output === undefined ||
    [input, output, cached].some((n) => Number.isNaN(n))
  ) {
    console.error(
      "usage: aieds usage --provider <label> --model <id> --input <n> --output <n> [--cached <n>]",
    );
    process.exitCode = 2;
    return;
  }
  const usage = {
    provider,
    model,
    inputTokens: input,
    outputTokens: output,
    cachedTokens: cached,
  };
  const color = terminalColor(await import("./core.mjs"), env);
  console.log(wrappers.receiptTextFromUsage(usage, color));
  await syncWrapperCall("other", wrappers.callFromUsage(usage), env);
}

const USAGE =
  "usage: aieds hook [host] | add-pc [--preview] [--yes] | plug find | plug log [--ip <address>] | plug summary | connect | disconnect | status | flush | install <host> | " +
  "receipt [--session <id> | --transcript <file> | --last grok] [--json] | explain [--session <id>] [--json] | " +
  "account [reset] [--json] | " +
  "ollama | chat-completion | usage";

/** The file the user ran (the bin, or the plugin script), symlinks resolved. */
function entryPath() {
  try {
    return process.argv[1] ? realpathSync(process.argv[1]) : "";
  } catch {
    return process.argv[1] ?? "";
  }
}

function commandIo(env) {
  return {
    stdout: process.stdout,
    stderr: process.stderr,
    stdin: process.stdin,
    env,
    isTTY: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    scriptPath: entryPath(),
  };
}

export async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  const env = process.env;
  if (mode === "hook") {
    // Hook mode never fails loudly: any error ends as exit 0 with no output.
    process.on("uncaughtException", () => process.exit(0));
    process.on("unhandledRejection", () => process.exit(0));
    try {
      await runHook(rest.find((a) => !a.startsWith("--")), env);
    } catch {
      // Swallow everything. A receipt is never worth breaking a session.
    }
    // Let the event loop drain instead of calling process.exit(): on a pipe a
    // forced exit can drop the JSON that was just written to stdout.
    process.exitCode = 0;
    return;
  }
  if (mode === "receipt") {
    await runReceipt(rest, env);
    return;
  }
  if (mode === "account") {
    await runAccount(rest, env);
    return;
  }
  if (mode === "ollama") {
    await runOllama(rest, env);
    return;
  }
  if (mode === "chat-completion") {
    await runChatCompletion(rest, env);
    return;
  }
  if (mode === "usage") {
    await runUsage(rest, env);
    return;
  }
  if (mode === "explain") {
    if (rest.includes("--json")) {
      await printJson(() => explainJsonObject(rest, env));
      return;
    }
    const core = await import("./core.mjs");
    // With a session (or --transcript / --last grok) the explanation also
    // carries the unrounded figures of that receipt. Without one, or when the
    // session cannot be found yet, it is the formulas alone.
    const named =
      argValue(rest, "--session") !== undefined ||
      argValue(rest, "--transcript") !== undefined ||
      argValue(rest, "--last") !== undefined;
    let receipt;
    let account;
    if (named) {
      const quiet = console.log;
      console.log = () => {};
      try {
        const found = await resolveTranscript(rest, core);
        if (found !== undefined) {
          receipt = core.receiptFor(found.parsed);
          account = await accountFor(found.parsed, receipt, sessionIdFromPath(found.path), env, { write: false });
        }
      } finally {
        console.log = quiet;
      }
    }
    console.log(core.formatExplanation(receipt, account));
    return;
  }
  if (mode === "connect" || mode === "disconnect" || mode === "status" || mode === "flush") {
    const c = await import("./connect.mjs");
    const run = { connect: c.runConnect, disconnect: c.runDisconnect, status: c.runStatus, flush: c.runFlush }[mode];
    process.exitCode = await run(rest, commandIo(env));
    return;
  }
  if (mode === "add-pc") {
    const a = await import("./addpc.mjs");
    process.exitCode = await a.runAddPc(rest, commandIo(env));
    return;
  }
  if (mode === "plug") {
    const p = await import("./plug.mjs");
    process.exitCode = await p.runPlug(rest, commandIo(env));
    return;
  }
  if (mode === "contribute") {
    const c = await import("./contribute.mjs");
    process.exitCode = await c.runContribute(rest, commandIo(env));
    return;
  }
  if (mode === "install") {
    const i = await import("./install.mjs");
    process.exitCode = i.runInstall(rest, commandIo(env));
    return;
  }
  if (mode === "--version" || mode === "-v" || mode === "version") {
    const s = await import("./syncclient.mjs");
    console.log(s.displayVersion());
    return;
  }
  console.log(USAGE);
  if (mode !== undefined && mode !== "--help" && mode !== "-h" && mode !== "help") process.exitCode = 2;
}

// Run only when this file is the one executed (the plugin hook). The npm bin
// imports main() and calls it, so importing this module never runs a command.
if (entryPath() === realpathSync(fileURLToPath(import.meta.url))) {
  main().catch((e) => {
    console.error(String(e && e.message ? e.message : e));
    process.exit(1);
  });
}
