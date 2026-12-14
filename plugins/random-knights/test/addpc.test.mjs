// `aieds add-pc`: a second computer adds its numbers with only the npm command.
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { connectDirect, fixture, hermeticEnv, runCli, startFakeServer, tmpDir } from "./helpers.mjs";

const CLAUDE_ID = "00000000-0000-4000-8000-000000000001";

/** Copies a fixture with its dates moved to yesterday, so the server's age limit never trips. */
function placeFixture(name, dest) {
  const day = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const text = readFileSync(fixture(name), "utf8").replace(/2026-01-01T/g, `${day}T`);
  mkdirSync(join(dest, ".."), { recursive: true });
  writeFileSync(dest, text);
}

async function setup() {
  const dir = tmpDir("rk addpc test ");
  const server = await startFakeServer();
  const env = hermeticEnv(dir, {
    AIEDS_SYNC_ENDPOINT: server.base,
    CLAUDE_CONFIG_DIR: join(dir, "claude"),
    CODEX_HOME: join(dir, "codex"),
  });
  placeFixture("session-tool-turns.jsonl", join(dir, "claude", "projects", "C--work-repo", `${CLAUDE_ID}.jsonl`));
  placeFixture(
    "codex-rollout.jsonl",
    join(dir, "codex", "sessions", "2026", "12", "09", "rollout-2026-12-09T00-00-00-00000000-0000-4000-8000-0000000000c1.jsonl"),
  );
  return { dir, server, env };
}

function sentBodies(server) {
  return server.requests.filter((r) => r.path === "syncReceipts").map((r) => r.raw);
}

test("add-pc --preview: totals and one receipt as sent, no network, no file", async () => {
  const { dir, server, env } = await setup();
  try {
    const r = await runCli(["add-pc", "--preview"], { env });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Found \d+ AI response\(s\) on this computer/);
    assert.match(r.stdout, /Tools: +Claude Code \d+, Codex \d+/);
    assert.match(r.stdout, /Each response is sent as one line like this, and nothing else:\n {2}\{"rid":"[0-9a-f]{32}"/);
    assert.match(r.stdout, /Preview only\. Nothing was sent and nothing was saved\./);
    assert.doesNotMatch(r.stdout, /CANARY/, "no prompt, folder, branch or instruction text");
    assert.equal(server.requests.length, 0);
    assert.ok(!existsSync(join(dir, "config")), "nothing written");
  } finally {
    await server.close();
  }
});

test("add-pc without a terminal or --yes shows the consent text and sends nothing", async () => {
  const { server, env } = await setup();
  try {
    const r = await runCli(["add-pc"], { env });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Connect this device to your Random Knights account\?/);
    assert.match(r.stdout, /Nothing was sent\. To send these, run the same command with --yes\./);
    assert.equal(server.requests.length, 0);
  } finally {
    await server.close();
  }
});

test("add-pc --yes: consent, link and code, then only allowlisted numbers; a re-run sends nothing", async () => {
  const { dir, server, env } = await setup();
  try {
    const r = await runCli(["add-pc", "--yes"], { env });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    const consent = r.stdout.indexOf("Connect this device to your Random Knights account?");
    const link = r.stdout.indexOf("/reports/connect/?code=KNGT-7QMP");
    assert.ok(consent >= 0 && link > consent, "consent text before the link");
    assert.match(r.stdout, /press Approve on your phone or any computer/);
    assert.doesNotMatch(r.stdout, /aieds connect --finish/);
    assert.doesNotMatch(r.stdout, /after each response/);
    const found = Number(r.stdout.match(/Found (\d+) AI response/)[1]);
    assert.ok(found >= 2);
    assert.equal(server.accepted.length, found);
    assert.match(r.stdout, new RegExp(`Done\\. Sent ${found} response\\(s\\)`));
    assert.match(r.stdout, /To undo: npx @randomknights\/aieds disconnect/);
    for (const body of sentBodies(server)) assert.doesNotMatch(body, /CANARY/);
    assert.ok(!r.stdout.includes(`rkd_${"T".repeat(43)}`), "the token is never printed");
    assert.equal(readdirSync(join(dir, "config")).includes("connect-pending.json"), false);

    const posts = sentBodies(server).length;
    const again = await runCli(["add-pc", "--yes"], { env });
    assert.equal(again.code, 0, again.stdout + again.stderr);
    assert.match(again.stdout, /already in your account\. Nothing to send\./);
    assert.equal(sentBodies(server).length, posts, "no second send");
  } finally {
    await server.close();
  }
});

test("add-pc uses the hook's ids: a response the hook already sent is not counted twice", async () => {
  const { dir, server, env } = await setup();
  try {
    await connectDirect(env, server);
    const hook = await runCli(["hook"], {
      env: { ...env, AIEDS_RECEIPTS: "1" },
      input: JSON.stringify({
        session_id: CLAUDE_ID,
        transcript_path: join(dir, "claude", "projects", "C--work-repo", `${CLAUDE_ID}.jsonl`),
        hook_event_name: "Stop",
      }),
    });
    assert.equal(hook.code, 0, hook.stdout + hook.stderr);
    const fromHook = server.accepted.length;
    assert.ok(fromHook >= 1);

    const r = await runCli(["add-pc", "--yes"], { env });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /Connect this device/, "already connected: no second sign-in");
    assert.match(r.stdout, new RegExp(`${fromHook} were already in your account`));
    assert.equal(new Set(server.accepted.map((x) => x.rid)).size, server.accepted.length);
  } finally {
    await server.close();
  }
});

test("add-pc with no sessions says so and sends nothing", async () => {
  const dir = tmpDir("rk addpc empty ");
  const server = await startFakeServer();
  try {
    const env = hermeticEnv(dir, {
      AIEDS_SYNC_ENDPOINT: server.base,
      CLAUDE_CONFIG_DIR: join(dir, "claude"),
      CODEX_HOME: join(dir, "codex"),
    });
    const r = await runCli(["add-pc", "--yes"], { env });
    assert.equal(r.code, 0);
    assert.match(r.stdout, /No AI sessions from the last 400 days were found/);
    assert.equal(server.requests.length, 0);
  } finally {
    await server.close();
  }
});
