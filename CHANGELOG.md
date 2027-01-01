# Changelog

Notable changes to this repository, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Version numbers here are AiEDs methodology versions, which follow semantic
versioning and are tagged `v<semver>`. The Claude Code and Codex plugin in
`plugins/random-knights` has its own version number; its changes are listed
under the AiEDs release they shipped in. E+ is a separate standard in this
repository, tagged `eplus-v<semver>`, and is not covered here.

This file starts at 2.5.0. The full rule-by-rule history of the standard,
back to 1.0.0, is the changelog table at the top of
[spec/methodology.md](spec/methodology.md). Every entry below comes from that
table, from the plugin's release notes in
[plugins/random-knights/README.md](plugins/random-knights/README.md), or from
the commit history. Numbers in parentheses are pull requests.

## [Unreleased]

### Fixed

- AiEDs 2.5.1 erratum (2027-01-01): sources were checked again and the wrong
  ones corrected. Table 3 now names the source and data year each grid
  value matches, or says it is not confirmed; the 400 W default is the A100
  SXM; the TPU rows are marked as not ratings; 0.35 J per TFLOP is marked as a
  best case; the Mature Reference Tree cites public figures beside its value;
  the EU AI Act reference is Annex XI, not Article 13; the Hugging Face and GHG
  Protocol mappings are corrected. No rule or number changes and no version
  bump, as with the 2.3.0 erratum. The full list is in `spec/methodology.md`.
- README: the current methodology is 2.5.1 (it said 2.2.0) and the MCP server
  has four tools. The laptop measurement record says its results are published.
  The AiEDs and E+ license lines name Random Knights, LLC.

### Added

- `aieds plug`: measured wall power from a Shelly Gen2+ smart plug (for
  example the Shelly Plug US Gen4). `find` lists the plugs on the home
  network, `log` saves one reading a second to a local CSV, and `summary`
  gives the energy of one run, total and above idle, to set beside its AiEDs
  receipt. It talks only to the plug's local RPC; nothing is sent. No factor
  or methodology change.
- `aieds plug bench`: runs one Ollama prompt several times per model (default
  5) and saves each run's energy above the model's loaded idle, measured at the
  wall, beside the AiEDs estimate for the same tokens. This collects the data a
  measured-device entry needs; it adds no figure to the factor table.
- Measurement record `spec/measurements/2026-12-15-rtx-3060-laptop-wall/`:
  whole-PC wall power for 5 runs each of llama3.2:latest, hermes3 and
  qwen3:8b on an RTX 3060 Laptop GPU, Ollama 0.40.22, with the raw bench CSV
  and a script that recomputes the summary. Measured over estimate: 0.32,
  1.33 and 1.60. A record, not a coefficient: no factor, methodology or
  receipt change.
- Install commands for Claude Code and Codex read `random-knights/standard`
  (lowercase) in the READMEs, the install table and `aieds install`. GitHub
  matches the owner and repository names in any case, and the marketplace name
  stays `standard`, so the install step is unchanged. Grok Build's pair stays
  as tested on 1.0.50 until it is rerun in lowercase.
- MCP server: new `aieds_receipt` tool. Give it the model and the token counts
  and it returns the same per-model receipt the plugin prints (energy, CO2e,
  water, tree-time). The counts are marked as the assistant's own estimate
  unless the caller says they were reported. `aieds_estimate` now points a
  known model to `aieds_receipt`, since its token path is the coarse 2.3
  fallback and reads about 10x higher than the per-model figure. No factor or
  methodology change; the server code is split into `server.ts` so a second
  entry can share it.
- `mcp/worker`: a hosted build of the MCP server for Cloudflare Workers
  (Streamable HTTP at `/mcp`, stateless, no sign-in, nothing stored). It has
  `aieds_receipt`, `aieds_estimate` and `aieds_factors`; `aieds_disclose`
  stays stdio only. CI bundles it with a dry run on Node 22 (Wrangler needs
  22.12 or newer); nothing deploys from CI.

- `aieds add-pc` adds another computer to your account with only
  `npx @randomknights/aieds add-pc`: no plugin, no sign-in on that computer. It
  reads the Claude Code, Codex and Grok Build session files there, shows the
  totals and one receipt exactly as sent, asks, signs in by a code you approve
  on any signed-in device, and sends only allowlisted numbers. Same receipt ids
  as the hook, so nothing counts twice; a re-run sends only what is new.

- Plugin 0.9.0: `/random-knights:aieds-connect` connects a computer to your
  reports page from inside Claude Code. It shows the consent text and asks
  first, then signs in with `aieds connect --start` and `--finish`, the
  existing device-code flow split in two for tools that show output only when
  a command ends. The first receipt on a computer that is not connected ends
  with a one-time line on how to connect. The community totals are hidden
  until their service is live: `aieds contribute on` against production says
  they are not available yet. The connect consent text and the disconnect
  message point at randomknights.ai/reports instead of the archived
  knightly.engineering. No figure, coefficient or rounding rule changes.
- Plugin 0.8.1: `/random-knights:aieds-account-reset` shows the account total
  and asks before it resets it; it no longer resets as soon as it loads. The
  `aieds account reset` command is unchanged. The marketplace entry now names
  Random Knights as the author (with the display name and repository), so
  plugin browsers that read only the entry stop showing an unknown developer.
  `plugin.json` points `icon` at the crown mark. The four command descriptions
  are shorter and lead with what each shows. No figure, coefficient or
  rounding rule changes.
- Docs: real examples of what AiEDs prints, in the root README, the plugin
  README and `docs/examples`: the receipt for a committed test session as
  text, the same receipt as color pictures in the default and light themes, a
  sample disclosure record (`session-owner-sample.aieds.json`) and one MCP
  `aieds_estimate` call. `scripts/gen-readme-examples.mjs` writes them from
  the plugin CLI and the MCP server, and CI fails if any of them drifts or the
  record stops validating against the schema. The plugin README's
  hand-typed receipt is replaced by the generated one. No figure, coefficient
  or rounding rule changes.
- Plugin: the Random Knights crown mark is the plugin's icon, at
  `plugins/random-knights/.claude-plugin/icon.png` (the site's 512 by 512
  icon, unchanged), so the Claude plugin directory has one to show. No code
  or manifest change.
- Plugin: `aieds receipt`, `aieds explain` and `aieds account` take `--json`
  and print one JSON object of unrounded numbers, with no color and no prose.
  `receipt --json` includes the session as a disclosure record that validates
  against `spec/aieds.schema.json`. No figure, coefficient or rounding rule
  changes, and the output without `--json` is the same as before.
- Plugin 0.8.0: the receipt starts with a title line and a row of column
  names, and the figures line up in columns. Commands run in a terminal can
  print the figures in color; hooks and files stay plain text (#122).
- MCP server: ready to publish on npm as `@randomknights/aieds-mcp` 2.5.1,
  packed from `packages/aieds-mcp`, with `mcpName`
  `io.github.random-knights/aieds` and a `server.json` for the official MCP
  Registry. CI packs it, checks its file list and runs the installed
  `aieds-mcp` bin as an MCP client would. The npm publish workflow offers it.
  The server now reports the methodology version, and its tool descriptions
  no longer say "AiEDs v1". No tool, input, figure or coefficient changes.
- MCP Registry: a manual workflow, `mcp-registry-publish.yml`, lists the
  server as `io.github.random-knights/aieds` from `server.json`, signed in
  with the job's GitHub identity. It checks that npm serves the version and
  `mcpName` first.

### Changed

- The CITATION contact moves from `knights@rand0m.ai` to
  `support@randomknights.ai`, because rand0m.ai lapses in November 2027.
- npm: `@randomknights/aieds` moves to 2.5.2 to ship plugin 0.8.0 (the
  receipt title, column names, aligned columns and terminal color, including
  the maroon ramp for light terminals) and `--json`. The methodology stays
  2.5.1: no rule, figure, coefficient or schema changes. The package version
  now carries the methodology's major and minor number and is never lower
  than it, and its patch can move on its own for a code change, the rule
  `@randomknights/earthplus` already follows. `@randomknights/aieds-mcp`
  keeps the exact methodology version. CI checks that the installed package
  prints the maroon ramp.
- Site: the standard site's home is now `standard.randomknights.ai`, with
  staging at `stg.standard.randomknights.ai`. The page, its canonical URL, the
  sitemap, the package and plugin homepages, the citation files and the docs
  point there. `standard.rand0m.ai` keeps serving the same tree. The published
  v2 schema `$id` and the `versions.json` source keep the old host, so nothing
  that validates or pins against them breaks; the next schema version, v3,
  takes the new host. No methodology, figure or schema change.

### Fixed

- `npx @randomknights/aieds status`, `contribute status` and `--version` now
  print the npm package's version (2.5.2) instead of the plugin client version
  (0.8.0) it was built from. The server and each record's `source` still get
  the client version.
- Plugin: `aieds receipt --last grok` stopped with an error before it read
  the session. It now reads the newest Grok Build session again.

## [2.5.1] - 2026-11-19

A patch to a label. No number changes, and records made under 2.0.0 through
2.5.0 remain valid.

### Changed

- The label for the default grid water figure is "US avg". It was "US
  average". This covers `gridBasisDefaultLabel` and the grid water note in
  `aieds-factors.json`, methodology section 2.6.5, rule W10 and test vector V7
  (#117, #120, #121).
- A requested region of "US avg" is read as the US average, the same as "US
  average", "US" or no region (#120).
- Plugin 0.7.2: the water line uses the new label and receipts name
  methodology 2.5.1 (#120).
- The npm package `@randomknights/aieds` is 2.5.1 (#120).
- The home page of standard.rand0m.ai was tidied (#119).
- Dependency updates in `mcp` and `spec`: hono, @hono/node-server,
  body-parser, zod, ip-address and fast-uri (#105, #106, #110, #111, #115,
  #118).

### Added

- Plugin 0.7.0: a shorter receipt with three scopes (this response, this
  session, your account), each with energy, carbon, water and tree-time at one
  significant figure. Cached text counts as free on the receipt. This follows
  methodology section 2.7, which is proposed and not ratified (#107, #108).
- Plugin 0.7.0: an account total kept on the user's own computer, with a
  command to show it and a command to reset it. It is never sent anywhere
  (#107).

### Removed

- K13, a response standard that lived in this repository, was retired on
  2026-11-03 and removed (#116).
- Plugin 0.7.1: the K13 session-start hook that plugin 0.7.0 had added (#109,
  #114).

### Fixed

- The plugin's transcript reader finds the first conversation record anywhere
  in a session file, not only on the first line (#113).

## [2.5.0] - 2026-10-18

A minor, additive release. No existing number changes, and records made under
2.0.0 through 2.4.0 remain valid. The version is dated 2026-10-18 in the
methodology and was tagged on 2026-10-23.

### Added

- Methodology section 2.6, Water, and Table 5. A disclosure may carry a
  modeled water figure: `waterL = energyKWh x (siteWUE + gridWaterIntensity)`,
  on a consumption basis, for inference only, always as a low to high range,
  with confidence `low` by rule.
- Water defaults: 0.36 L/kWh on site plus 4.52 L/kWh at the power plant (4.88
  L/kWh, range 1.77 to 11.3), from LBNL-2001637 (Shehabi et al. 2024), the US
  average.
- A third required sentence, "Water is a modeled estimate.", a list of words
  that must not appear in water copy, and conformance rules W1 to W11.
- The teaspoon (5 mL) as an educational comparison for water.
- An optional top-level `water` block in the schema. Records without it stay
  valid.
- Plugin 0.5.0: a water line on the receipt, from the same energy figure.
- Plugin 0.5.0: `aieds contribute on | off | status | preview | submit |
  delete`, an opt-in way to add daily summaries to community totals. It is off
  by default (#100).
- Plugin 0.5.0: a reader for Copilot CLI, installed with `aieds install
  copilot`.

### Changed

- Plugin 0.6.0: the receipt is up to four lines, not one paragraph. The
  water range, the full disclaimers and the unrounded figures moved to `aieds
  explain`. No factor or computed value changed (#103).

[Unreleased]: https://github.com/random-knights/standard/compare/v2.5.1...HEAD
[2.5.1]: https://github.com/random-knights/standard/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/random-knights/standard/compare/v2.4.0...v2.5.0
