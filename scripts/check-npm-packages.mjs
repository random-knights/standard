#!/usr/bin/env node
// Gate for the npm packages built from this repository.
//
// For each package: pack it (which runs its prepack staging), hold the tarball
// file list to an exact allowlist, refuse anything shaped like a test, fixture,
// secret or environment file, then install the real tarball into an empty
// project and use it the way its README says to. A package whose file list
// changes must change EXPECTED here in the same commit, which puts the change
// in front of a reviewer instead of in a published tarball.
//
// Publishing is not done here. CI runs `npm publish --dry-run` separately.
//
// Usage: node scripts/check-npm-packages.mjs
import { execFileSync, execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const EXPECTED = {
  aieds: [
    "LICENSE",
    "LICENSE-DOCS",
    "NOTICE",
    "README.md",
    "lib/dist/factors.d.ts",
    "lib/dist/factors.js",
    "lib/dist/index.d.ts",
    "lib/dist/index.js",
    "lib/dist/water.d.ts",
    "lib/dist/water.js",
    "bin/aieds.mjs",
    "package.json",
    "spec/aieds.schema.json",
    "spec/v2/aieds-factors.json",
    "src/cli/addpc.mjs",
    "src/cli/aieds.mjs",
    "src/cli/connect.mjs",
    "src/cli/consent-contribute.txt",
    "src/cli/contribute.mjs",
    "src/cli/contributeflow.mjs",
    "src/cli/core.mjs",
    "src/cli/hosts.mjs",
    "src/cli/hosts/codex.mjs",
    "src/cli/hosts/copilot.mjs",
    "src/cli/hosts/grok.mjs",
    "src/cli/hosts/util.mjs",
    "src/cli/install.mjs",
    "src/cli/plug.mjs",
    "src/cli/receipts.mjs",
    "src/cli/store.mjs",
    "src/cli/syncclient.mjs",
    "src/cli/syncflow.mjs",
    "src/cli/wrappers.mjs",
    "src/vendor/lib/dist/factors.js",
    "src/vendor/lib/dist/index.js",
    "src/vendor/lib/dist/water.js",
    "src/vendor/spec/v2/aieds-factors.json",
  ],
  "aieds-mcp": [
    "LICENSE",
    "LICENSE-DOCS",
    "NOTICE",
    "README.md",
    "mcp/dist/estimate.js",
    "mcp/dist/factors.js",
    "mcp/dist/index.js",
    "mcp/dist/receipt.js",
    "mcp/dist/server.js",
    "mcp/dist/water.js",
    "package.json",
    "spec/aieds.schema.json",
    "spec/v2/aieds-factors.json",
  ],
  earthplus: [
    "LICENSE",
    "LICENSE-DOCS",
    "NOTICE",
    "README.md",
    "dist/cli.js",
    "dist/index.d.ts",
    "dist/index.js",
    "methodology.md",
    "package.json",
  ],
};

// The E+ standard version the methodology text declares ("**Version:** x.y.z").
// The earthplus package's MAJOR.MINOR must equal this standard's MAJOR.MINOR.
// Its PATCH is the checker's own, so a checker fix (1.2.0 -> 1.2.1) ships
// without the standard moving, and the bundled methodology is still checked to
// be exactly this version.
const EPLUS_VERSION = (() => {
  const m = readFileSync(join(repoRoot, "eplus", "v1", "methodology.md"), "utf8").match(
    /^\*\*Version:\*\* (\d+\.\d+\.\d+)/m,
  );
  if (!m) throw new Error("eplus/v1/methodology.md declares no **Version:**");
  return m[1];
})();

// Never in a tarball, whatever the allowlist says.
const FORBIDDEN = [
  /(^|\/)(test|tests|__tests__|fixtures?|examples?)\//i,
  /\.test\.[cm]?[jt]s$/i,
  /(^|\/)\.env/i,
  /(^|\/)\.npmrc$/i,
  /secret/i,
  /\.(pem|key|p12|pfx|tgz)$/i,
  /\.tsbuildinfo$/i,
];

// Smoke tests: the README usage, run against the installed tarball.
const SMOKE = {
  aieds: `
import { disclosureFromResponse, schemaRecordFromDisclosure, METHODOLOGY_VERSION } from "@randomknights/aieds";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const schema = require("@randomknights/aieds/schema.json");
const factors = require("@randomknights/aieds/factors.json");
const pkg = require("@randomknights/aieds/package.json");
if (METHODOLOGY_VERSION !== factors.methodologyVersion) throw new Error("version drift");
// The package carries the methodology's major.minor and is never lower than
// it; the patch can move on its own for a code change (2.5.2 implements 2.5.1).
const part = (v, i) => parseInt(v.split(".")[i], 10);
const sameLine = part(pkg.version, 0) === part(METHODOLOGY_VERSION, 0) && part(pkg.version, 1) === part(METHODOLOGY_VERSION, 1);
if (!sameLine || part(pkg.version, 2) < part(METHODOLOGY_VERSION, 2)) throw new Error("package version " + pkg.version + " does not implement methodology " + METHODOLOGY_VERSION);
if (!String(schema.$id).includes("aieds")) throw new Error("schema not loaded");
const d = disclosureFromResponse({ provider: "GoogleAI", model: "gemini-2.0-flash", inputTokens: 412, outputTokens: 890 });
if (!(d.energyWh > 0) || d.provenance !== "vendor-published") throw new Error("bad disclosure");
const r = schemaRecordFromDisclosure(d, { id: "x", subject: { kind: "model", name: "m" }, scope: "inference", window: "PT1S", source: "smoke" });
if (r.energyKWh !== d.energyWh / 1000) throw new Error("bad record");
const { waterFromEnergyWh, waterLine } = await import("@randomknights/aieds");
const w = waterFromEnergyWh(0.24);
if (!w || w.confidence !== "low" || w.basis !== "US avg" || !/Modeled estimate\.$/.test(waterLine(w))) throw new Error("bad water estimate");
console.log("aieds smoke ok", METHODOLOGY_VERSION);
`,
  // The installed bin, spoken to over stdio the way an MCP client does:
  // initialize, list the tools, call each one once. The server must report the
  // package version, and the package version must be the methodology version
  // of the table it ships, exactly (@randomknights/aieds may run a patch ahead).
  "aieds-mcp": `
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
const pkgPath = require.resolve("@randomknights/aieds-mcp/package.json");
const pkg = require(pkgPath);
const factors = require("@randomknights/aieds-mcp/spec/v2/aieds-factors.json");
if (pkg.version !== factors.methodologyVersion) throw new Error("package version " + pkg.version + " is not methodology " + factors.methodologyVersion);
const child = spawn(process.execPath, [join(dirname(pkgPath), pkg.bin["aieds-mcp"])], { stdio: ["pipe", "pipe", "inherit"] });
const waiters = new Map();
let buf = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  buf += chunk;
  for (let i = buf.indexOf("\\n"); i >= 0; i = buf.indexOf("\\n")) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (waiters.has(msg.id)) waiters.get(msg.id)(msg);
  }
});
const send = (m) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\\n");
let nextId = 1;
const call = (method, params) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error("no answer to " + method)), 15000);
    waiters.set(id, (m) => {
      clearTimeout(timer);
      if (m.error) reject(new Error(method + ": " + JSON.stringify(m.error)));
      else resolve(m.result);
    });
    send({ id, method, params });
  });
const tool = async (name, args) => JSON.parse((await call("tools/call", { name, arguments: args })).content[0].text);
try {
  const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "0.0.0" } });
  if (init.serverInfo.version !== pkg.version) throw new Error("server reports " + init.serverInfo.version + ", package is " + pkg.version);
  send({ method: "notifications/initialized" });
  const names = (await call("tools/list", {})).tools.map((t) => t.name).sort().join(",");
  if (names !== "aieds_disclose,aieds_estimate,aieds_factors,aieds_receipt") throw new Error("unexpected tools: " + names);
  const est = await tool("aieds_estimate", { subject: { kind: "model", name: "smoke" }, compute: { gpuSeconds: 3600, hardware: "NVIDIA H100 SXM" } });
  if (!(est.energyKWh > 0) || est.confidence !== "med" || est.methodologyVersion !== pkg.version || !est.water) throw new Error("bad estimate");
  const rec = await tool("aieds_receipt", { model: "gpt-4o", inputTokens: 1000, outputTokens: 250 });
  if (!(rec.energyWh > 0) || rec.methodologyVersion !== pkg.version || !rec.receipt.startsWith("AiEDs energy receipt")) throw new Error("bad receipt");
  const fac = await tool("aieds_factors", {});
  if (fac.methodologyVersion !== pkg.version) throw new Error("factors report " + fac.methodologyVersion);
  const dis = await tool("aieds_disclose", { disclosure: {} });
  if (dis.conforms !== false || !dis.errors.length) throw new Error("the schema did not reject an empty record");
  console.log("aieds-mcp smoke ok", pkg.version);
} finally {
  child.kill();
}
`,
  // Both module systems, one conforming and one nonconforming sample document.
  earthplus: `
import { verifyPublishedScoreDoc, formatConformanceReport } from "@randomknights/earthplus";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const cjs = require("@randomknights/earthplus");
const pkg = require("@randomknights/earthplus/package.json");
const methodology = readFileSync(require.resolve("@randomknights/earthplus/methodology.md"), "utf8");
const eplusVersion = ${JSON.stringify(EPLUS_VERSION)};
const line = (v) => v.split(".").slice(0, 2).join(".");
if (!methodology.includes("**Version:** " + eplusVersion)) throw new Error("the bundled methodology is not E+ " + eplusVersion);
if (line(pkg.version) !== line(eplusVersion)) throw new Error("package version " + pkg.version + " does not implement E+ " + eplusVersion);
if (cjs.verifyPublishedScoreDoc !== verifyPublishedScoreDoc) throw new Error("require and import disagree");
const good = verifyPublishedScoreDoc(JSON.parse(readFileSync("conforming.json", "utf8")));
if (!good.ok || good.findings.length) throw new Error("conforming sample failed: " + formatConformanceReport(good));
const bad = verifyPublishedScoreDoc(JSON.parse(readFileSync("nonconforming.json", "utf8")));
if (bad.ok || !bad.findings.some((f) => f.path === "global.score")) throw new Error("nonconforming sample passed");
console.log("earthplus smoke ok", pkg.version);
`,
};

// Sample documents the earthplus smoke test checks, copied into the app.
const SAMPLES = {
  earthplus: ["conforming.json", "nonconforming.json"],
};

const npm = (args, cwd) =>
  execSync(`npm ${args}`, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

let failed = false;
const fail = (msg) => {
  console.error(`FAIL ${msg}`);
  failed = true;
};

for (const name of Object.keys(EXPECTED)) {
  const pkgDir = join(repoRoot, "packages", name);
  const outDir = mkdtempSync(join(tmpdir(), `npm-${name}-`));
  const manifest = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
  const packed = JSON.parse(npm(`pack --json --pack-destination "${outDir}"`, pkgDir));
  const files = packed[0].files.map((f) => f.path).sort();
  const expected = [...EXPECTED[name]].sort();

  const extra = files.filter((f) => !expected.includes(f));
  const missing = expected.filter((f) => !files.includes(f));
  if (extra.length) fail(`${name}: unexpected files in tarball: ${extra.join(", ")}`);
  if (missing.length) fail(`${name}: files missing from tarball: ${missing.join(", ")}`);
  for (const f of files) {
    if (FORBIDDEN.some((re) => re.test(f))) fail(`${name}: forbidden file in tarball: ${f}`);
  }
  console.log(`${packed[0].id}: ${files.length} files`);
  for (const f of files) console.log(`  ${f}`);

  // Install the real tarball into an empty project and use it.
  const tgz = readdirSync(outDir).find((f) => f.endsWith(".tgz"));
  const app = mkdtempSync(join(tmpdir(), `npm-${name}-app-`));
  writeFileSync(join(app, "package.json"), '{"name":"smoke","private":true,"type":"module"}\n');
  // A package with no dependencies installs with no network at all. One with
  // dependencies (aieds-mcp) fetches them from the registry, the same as a user.
  const offline = Object.keys(manifest.dependencies ?? {}).length ? "--prefer-offline" : "--offline";
  npm(`install --no-audit --no-fund ${offline} "${join(outDir, tgz)}"`, app);
  writeFileSync(join(app, "smoke.mjs"), SMOKE[name]);
  for (const f of SAMPLES[name] ?? []) copyFileSync(join(pkgDir, "test", f), join(app, f));
  try {
    process.stdout.write(execFileSync(process.execPath, ["smoke.mjs"], { cwd: app, encoding: "utf8" }));
  } catch (err) {
    fail(`${name}: smoke test against the installed tarball: ${err.stderr || err.message}`);
  }
  if (name === "aieds") {
    // The installed `aieds` bin runs: version, a receipt from a usage line, a
    // status that says nothing leaves the computer, and an install that only
    // shows a diff. Everything goes to a throwaway config and Copilot home.
    const home = mkdtempSync(join(tmpdir(), "npm-aieds-home-"));
    const env = {
      ...process.env,
      AIEDS_CONFIG_DIR: join(home, "cfg"),
      COPILOT_HOME: join(home, "copilot"),
      CLAUDE_CONFIG_DIR: join(home, "claude"),
      CODEX_HOME: join(home, "codex"),
      GROK_HOME: join(home, "grok"),
    };
    const bin = (args) =>
      execSync(`npm exec --offline -- aieds ${args}`, { cwd: app, encoding: "utf8", env, stdio: ["ignore", "pipe", "inherit"] });
    try {
      // The installed bin says the version npm installed, not the plugin's.
      const said = bin("--version").trim();
      if (said !== manifest.version) fail(`aieds: --version printed ${said}, the package is ${manifest.version}`);
      if (!/^this response {3}/m.test(bin("usage --provider Test --model test-model --input 100 --output 20"))) {
        fail("aieds: usage printed no receipt");
      }
      // The light-terminal maroon ramp ships: forced color, light theme,
      // truecolor puts the first maroon (#723848) on the receipt.
      const colorEnv = { ...env, AIEDS_COLOR: "always", AIEDS_THEME: "light", COLORTERM: "truecolor" };
      delete colorEnv.NO_COLOR;
      const painted = execSync("npm exec --offline -- aieds usage --provider Test --model test-model --input 100 --output 20", {
        cwd: app,
        encoding: "utf8",
        env: colorEnv,
        stdio: ["ignore", "pipe", "inherit"],
      });
      if (!painted.includes("\u001b[1;38;2;114;56;72m")) fail("aieds: the light theme did not print the maroon ramp");
      const status = bin("status");
      if (!status.startsWith(`aieds ${manifest.version}\n`)) fail(`aieds: status did not open with aieds ${manifest.version}`);
      if (!/not connected/.test(status)) fail("aieds: status did not say it is not connected");
      if (!/Nothing was written/.test(bin("install copilot"))) fail("aieds: install copilot did not stop at the diff");
      if (!/No AI sessions/.test(bin("add-pc --preview"))) fail("aieds: add-pc --preview did not run");
      console.log("aieds bin ok (version, usage, maroon light theme, status, install diff, add-pc preview)");
    } catch (err) {
      fail(`aieds: the installed bin failed: ${err.message}`);
    }
  }
  if (name === "aieds-mcp") {
    // server.json is what the owner hands to the MCP Registry. It must name
    // this package, at this version, under the package's own mcpName, or the
    // registry refuses it (it checks mcpName in the published package.json).
    const server = JSON.parse(readFileSync(join(pkgDir, "server.json"), "utf8"));
    const entry = (server.packages ?? []).find((p) => p.registryType === "npm");
    if (server.name !== manifest.mcpName) fail(`aieds-mcp: server.json name ${server.name} is not mcpName ${manifest.mcpName}`);
    if (!/^io\.github\.random-knights\//.test(manifest.mcpName ?? "")) fail("aieds-mcp: mcpName is not under io.github.random-knights/");
    if (server.version !== manifest.version) fail(`aieds-mcp: server.json version ${server.version} is not ${manifest.version}`);
    if (!entry || entry.identifier !== manifest.name || entry.version !== manifest.version) {
      fail("aieds-mcp: server.json packages[npm] does not name this package at this version");
    }
    if (!(server.description?.length <= 100)) fail("aieds-mcp: server.json description is over the registry's 100 characters");
    if (!existsSync(join(app, "node_modules", ".bin", "aieds-mcp"))) fail("aieds-mcp: npm linked no aieds-mcp bin");
    else console.log("aieds-mcp bin ok (linked, server.json matches the package)");
  }
  if (name === "earthplus") {
    // The installed bin: exit 0 on the conforming sample, exit 1 on the other.
    const status = (file) => {
      try {
        npm(`exec --offline -- eplus-conformance ${file}`, app);
        return 0;
      } catch (err) {
        return err.status;
      }
    };
    const good = status("conforming.json");
    const bad = status("nonconforming.json");
    if (good !== 0) fail(`earthplus: eplus-conformance exited ${good} on the conforming sample`);
    if (bad !== 1) fail(`earthplus: eplus-conformance exited ${bad} on the nonconforming sample`);
    if (good === 0 && bad === 1) console.log("earthplus bin ok (exit 0 conforming, exit 1 nonconforming)");
  }
}

if (failed) process.exit(1);
console.log("npm packages: file lists and installed smoke tests ok");
