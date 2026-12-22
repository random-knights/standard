// The Ai Emissions Meter's popup (random-knights/ai extensions/aieds-meter,
// public in the Chrome Web Store since 2026-12-22) links "AiEDs" and "How we
// count" to https://standard.randomknights.ai/aieds/v2/methodology. That path
// is not a file this site serves (the methodology is methodology.md), so it
// 404ed. A shipped extension cannot be re-pointed without a store review, so
// the site redirects the path to the readable docs on randomknights.xyz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync(new URL("../../firebase.json", import.meta.url), "utf8"));
const site = cfg.hosting.find((h) => h.target === "standard");

test("the meter's methodology links land on a real page", () => {
  const r = (site.redirects ?? []).find((x) => x.source === "/aieds/v2/methodology");
  assert.ok(r, "redirect for /aieds/v2/methodology");
  assert.equal(r.destination, "https://randomknights.xyz/aieds/");
  assert.equal(r.type, 301);
});

test("no redirect shadows a published artifact", () => {
  for (const r of site.redirects ?? []) {
    assert.doesNotMatch(r.source, /\.(json|md)$/, r.source);
  }
});
