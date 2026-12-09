# Contributing to AiEDs

## What belongs here

- **Schema changes** (`spec/aieds.schema.json`) - new fields, stricter validation, or clarifications. Must remain backward-compatible within a major version.
- **Factor table / methodology updates** (`spec/methodology.md`, `mcp/src/factors.ts`) - new hardware, updated grid intensities, new regions. Owner-ratified (see Governance below).
- **Reference-library changes** (`lib/`) - MUST keep the parity fixture green (it pins the shipped rand0m.ai app's numbers); constant changes are methodology changes (owner-ratified).
- **MCP server fixes and new tools** (`mcp/`) - bug fixes, additional tool parameters, new estimation paths.
- **New conformance examples** (`spec/examples/`) - must be valid against the schema; validate with `node examples/validate.mjs`.

## Out of scope (v1)

The read API/SDK and `.well-known/aieds.json` are deferred to v1.1. Do not add network calls, auth, or external service dependencies to the v1 codebase. The MCP server must remain keyless.

One reviewed exception: the `aieds` command and the Claude Code and Codex plugin (`plugins/random-knights/scripts`) have an OPT-IN receipts sync. With no `aieds connect` they make no network call and write no sync file (tests assert it); the one file they keep by default is the local account total (`account-total.json` in the user config folder: numbers and hashed session keys only), which no network code reads (tests assert its contents). After `connect` they send only the allowlist in `scripts/receipts.mjs`, which is a copy of the service's table. Any change to that allowlist, to what is read from a host's session file, or to the consent text in `scripts/connect.mjs` or `consent-contribute.txt` is a privacy change and needs the owner. The same holds for the OPT-IN community contribution (`aieds contribute`): with no `contribute.json` it makes no network call and writes no file (tests assert it), and what it sends is the bucket allowlist `BUCKET_FIELDS` in `scripts/contributeflow.mjs`, a copy of the service's table; changing that table, the consent text digest, or the consent version is a privacy change. The canary test (`test/canary.test.mjs`) must keep passing for every host.

## Dev setup

```bash
# Schema + examples
cd spec
npm install
node examples/validate.mjs      # all 3 examples must pass

# Reference library
cd lib
npm install
npm run build                   # TypeScript -> dist/
npm test                        # parity fixture vs the shipped app + contract tests

# MCP server
cd mcp
npm install
npm run build                   # TypeScript -> dist/
npm test                        # node:test unit tests
```

Gate before submitting: `validate.mjs` passes + `npm run build` clean + `npm test` all green.

## Versioning and governance

AiEDs uses two independent version numbers:

| Version | Where | Meaning |
|---------|-------|---------|
| **Methodology version** | `spec/methodology.md` header + `mcp/src/factors.ts` `METHODOLOGY_VERSION` + `lib/src/index.ts` `METHODOLOGY_VERSION` | Bumped when factor tables or the compute path changes. Semver: patch for table corrections, minor for new factors/regions, major for path changes. |
| **Schema version** | `spec/aieds.schema.json` `$id` URI | Bumped when the disclosure shape changes (new required fields = major; new optional fields = minor). |

**Factor table / methodology changes are owner-ratified.** The rule (mirroring ADR 0008):

1. Open a PR with the proposed change and a CHANGELOG entry.
2. The PR must update `methodology.md`, `mcp/src/factors.ts`, and the CHANGELOG in `methodology.md` atomically.
3. All existing conformance examples must still pass (or be updated with rationale).
4. An owner merges - no silent drift via unreviewed commits.

Schema-only changes (documentation, stricter patterns) can be merged by any maintainer after CI passes.

## Releasing

Two things are released from this repository: the npm packages and the
standard.randomknights.ai site. Merging to `main` deploys only the staging site;
npm packages and the production site are released separately.

### npm packages

Three packages are built from `packages/`, each staged at pack time from its
canonical files by `scripts/stage-npm-package.mjs`:

| Package | Version source | Contents |
|---------|----------------|----------|
| `@randomknights/aieds` | `spec/methodology.md` (same major.minor, patch may run ahead) | reference library, JSON Schema, coefficient tables, and the `aieds` command (staged from `plugins/random-knights/scripts`) |
| `@randomknights/aieds-mcp` | `spec/methodology.md` (exact) | the AiEDs MCP server (built from `mcp/`), the JSON Schema and the coefficient table, plus `server.json` for the MCP Registry |
| `@randomknights/earthplus` | `eplus/v1/methodology.md` | E+ conformance checker (library and `eplus-conformance` CLI) and the E+ methodology text |

Nothing else is published. The repository root, `lib/` and `mcp/` are marked
`"private": true` and are never published; `lib/` reaches npm only inside
`@randomknights/aieds`, the MCP server only inside `@randomknights/aieds-mcp`,
and the E+ checker only inside `@randomknights/earthplus`. The old `@random-knights/*` scope is retired.

1. Land the change on `main` via PR with CI green. The `packages` CI job packs
   every package, holds each tarball to an exact file list, installs it into
   an empty project, smoke tests it, and runs `npm publish --dry-run`.
2. Bump the version in `packages/<name>/package.json` on `main`, via PR, by
   the rule in the table above. `@randomknights/aieds` may move its patch on
   its own for a code change that leaves the standard alone (2.5.2 implements
   2.5.1); `@randomknights/aieds-mcp` and its `server.json` carry the exact
   methodology version. npm refuses to publish over an existing version, and
   a staged version holds its number too.
3. STAGE it with the `npm publish` workflow
   (`.github/workflows/npm-publish.yml`, manual dispatch from `main`, choose
   the package). It uses npm trusted publishing with provenance; there is no
   npm token anywhere. It runs only once the repository variable
   `NPM_TRUSTED_PUBLISHING` is `enabled` and the package on npmjs.com names
   this repository, that workflow file and the `npm-publish` environment as
   its trusted publisher. A package's very first version is published by the
   owner by hand, because a trusted publisher can only be added to a package
   that already exists.
4. PROMOTE it. The workflow runs `npm stage publish`, so a green run has
   staged the version, not published it. Nothing is on the registry until the
   owner approves:

   ```
   npm stage list @randomknights/<name>
   npm stage approve <stage-id>     # prompts for 2FA
   npm stage reject  <stage-id>     # discards it instead
   ```

5. Confirm: `npm run check:published` should report every surface `ok`.
6. For `@randomknights/aieds-mcp` only, list the new version on the official
   MCP Registry: run the `MCP Registry publish` workflow
   (`.github/workflows/mcp-registry-publish.yml`, manual dispatch from
   `main`) once npm serves it. It signs in with the job's GitHub identity
   and stops if npm does not serve the `server.json` version and `mcpName`.

WHY TWO STEPS. The trusted publisher is deliberately configured WITHOUT "allow
direct publish", which is npm's own recommendation. CI builds the tarball and
proves it; a human decides it ships. `npm stage approve` requires 2FA and so
cannot be done by a workflow, which is what makes the gate real rather than a
convention.

An unchecked box does NOT reroute a direct publish to staging, it refuses it:
on 2026-09-25 this workflow still ran `npm publish` and failed with
`403 OIDC permission denied for this action`. The gate was right; the command
was wrong.

Publishing is owner-only.

### The standard.randomknights.ai site

The machine-artifact host is Firebase Hosting (project `randomknights-xyz`,
hosting target `standard`, site `standard-rand0m-ai`; `firebase.json` and
`.firebaserc` are in this repo). Staging deploys automatically on merge to
main: `.github/workflows/80-staging-deploy.yml` builds the site, runs the
same `site-output.test.mjs` gate this section describes below, deploys it
to `abc-standard-rand0m-ai` in the `randomknights-abc` project, and proves
the served bytes match before the run is called green. It is reachable at
`https://abc-standard-rand0m-ai.web.app` and at the custom hostname
`https://stg.standard.randomknights.ai`.

Production remains a separate, owner-only deploy. From a clean checkout of
`main`, owner identity only:

```
npm run publish:site
```

That runs the build, the gate, the deploy and a verification of the LIVE site,
in that order, and stops at the first failure.

RUN IT AS ONE COMMAND. The three steps it wraps used to be copied out
separately, and on 2026-09-24 only the last one was. `hosting:standard`
publishes `.firebase/standard-site`, a GITIGNORED build output, so a deploy
without `scripts/build-site.mjs` first re-ships the tree that was last built
locally, prints a hosting URL and exits 0. AiEDs 2.4.0 had merged; the site
kept serving 2.3.0, and nothing anywhere said so.

To check whether the live site is behind this checkout, at any time, with no
credentials:

```
npm run check:published
```

`.github/workflows/85-published-drift.yml` runs that daily. It compares THREE
release surfaces to this repository and fails only when one is BEHIND, so an
ordinary merge does not make it red. It holds no production credential;
publishing is still an owner act.

| Surface | What it is | How it is fixed |
|---------|------------|-----------------|
| site | `standard.randomknights.ai`, the canonical text and factor tables | `npm run publish:site` |
| npm | what `npm i @randomknights/...` installs | owner; see `.github/workflows/npm-publish.yml` |
| releases | the citable tag per ratified version, for each standard | owner; annotated tag, per the scheme below and the tagging note in `spec/methodology.md` |

A standard is not published until all three agree. The check watched the site
alone until 2026-09-25, when an outside reader found npm serving AiEDs 2.3.0
and the releases stopped at v2.0.0 while the site was correctly on 2.4.0. The
site check was green the whole time.

### Release tags and GitHub Releases

This repository carries two standards and one tag namespace, and their
version numbers collide (AiEDs 2.x, E+ 1.x). The original series,
`v1.0.0` to `v2.4.0`, tracks AiEDs and is not renamed or moved. E+ uses
a prefix:

| Standard | Tag | Example | Version source |
|----------|-----|---------|----------------|
| AiEDs | `v<semver>` | `v2.4.0` | `spec/methodology.md` |
| E+ | `eplus-v<semver>` | `eplus-v1.2.1` | `eplus/v1/methodology.md` |

Rules:

1. **One tag per ratified version, annotated.** `git tag -a`, never a
   lightweight tag, pointing at the commit on `main` that ratified that
   version (the merge or squash commit, not a branch commit). A draft that
   was never ratified gets no tag.
2. **A tag is never moved or deleted.** If a tag is wrong, say so in a new
   release note and tag the next version.
3. **A GitHub Release is created from each tag**, with the notes drafted from
   that version's changelog entry. The release is not marked pre-release. Only
   the newest release of a series may be marked latest; GitHub allows one
   latest release per repository, so when a backfill is created after a newer
   tag exists, create it with `--latest=false`.
4. **Backfills are stated plainly.** A tag cut after the fact says in its
   annotation and in its release notes that it is a backfill, names the date
   it was cut, and names the commit that ratified the version. The 2026-07-12
   AiEDs backfill in the tagging note of `spec/methodology.md` is the
   precedent. A backfill never claims the tag existed at the time.
5. **Tagging, pushing tags and creating releases are owner acts.** The drift
   check below reads the result; it publishes nothing.

`npm run check:published` compares the newest tag in each series with the
version in `spec/v2/standard-versions.json`. AiEDs keeps its exact-tag test.
E+ fails when its newest tag is BEHIND the repository version or the series
has no tag at all, and never fails when a tag is ahead. A ratified version
with no tag therefore turns the daily `85-published-drift` run red until the
owner cuts it; that is the check working, not a fault in the check. Tags under
any other prefix are not read.

`npm test` in `spec/` runs `test/site-output.test.mjs`, which rebuilds the
tree and refuses if any served file is not byte-identical to its repo source
or if a promised artifact is missing. Do not deploy from a tree where that
test is red, and never deploy from a checkout that was not made with the
repo's `.gitattributes` in force: on 2026-08-31 a hand deploy from such a
working copy shipped the schema as CRLF, so its download hash never matched
the repo, and left `aieds-factors.json` and `methodology.md` at 404.

Verify after deploying. Both hashes must be equal:

```
curl -s https://standard.randomknights.ai/aieds/v2/aieds.schema.json | sha256sum
git show main:spec/aieds.schema.json | sha256sum
curl -sI https://standard.randomknights.ai/aieds/v2/aieds-factors.json | head -1
```

## Keyless rule

The MCP server (`mcp/`) must never require an API key, auth token, environment secret, or private dependency. It reads only `spec/aieds.schema.json` (bundled in the repo) and emits deterministic results from factor tables. Any PR that adds a network call, secret, or private package will be rejected.

## License of contributions

By contributing you agree that your contribution is licensed under the file
that covers the path you changed, as listed at the end of
[LICENSE](LICENSE) and [LICENSE-DOCS](LICENSE-DOCS) and summarized in
[NOTICE](NOTICE):

- Apache 2.0 under [LICENSE](LICENSE): code and the schema, including `lib/`,
  `mcp/` (except its README), `spec/aieds.schema.json`, the E+ conformance
  checker in `eplus/v1/conformance/` (except its README),
  `scripts/`, `packages/` (except the READMEs) and `.github/`.
- CC BY 4.0 under [LICENSE-DOCS](LICENSE-DOCS): the standards' text and data,
  including `spec/methodology.md`, `spec/v2/aieds-factors.json`,
  `spec/v2/standard-versions.json`, `spec/examples/*.json`,
  `eplus/v1/methodology.md`, and the repository documentation.

A path listed in neither file follows the same split: code is Apache 2.0,
prose and data are CC BY 4.0.
