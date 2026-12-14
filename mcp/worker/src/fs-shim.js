// The Worker has no file system. The shared server code reads the published
// factor table with readFileSync (mcp/src/factors.ts), so wrangler.toml points
// "node:fs" here and this module hands back the same table, bundled into the
// Worker at build time from its one canonical file. No copy is committed.
import factors from "../../../spec/v2/aieds-factors.json";

const FILES = new Map([["/spec/v2/aieds-factors.json", JSON.stringify(factors)]]);

export function readFileSync(path) {
  const p = String(path instanceof URL ? path.pathname : path);
  for (const [suffix, text] of FILES) if (p.endsWith(suffix)) return text;
  throw new Error(`The AiEDs Worker has no file ${p}.`);
}

export default { readFileSync };
