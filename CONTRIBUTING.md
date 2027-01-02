# Contributing

Thanks for your interest in improving `@human-kit/ui`. This guide
covers how to get set up and the workflow we use for changes.

## Prerequisites

- [pnpm](https://pnpm.io) 10+ (package manager and task runner)
- Node.js 22.12+

> The repo pins pnpm via the `packageManager` field, so `corepack enable` will
> use the exact version automatically.

## Getting started

```bash
git clone https://github.com/human-kit/ui.git
cd ui
pnpm install
pnpm run dev        # start the docs/demo app
```

## Repository layout

- `packages/ui/` — the publishable library (`@human-kit/ui`).
- `docs/` — documentation site and interactive playground.
- `.changeset/` — versioning and release notes.
- `scripts/` — repo automation (PR workflow, changeset helpers, TODO linting).
- `bench/` — the benchmark of each component and the history of each version.

## Development workflow

1. Create a feature branch off `main`.
2. Make your change. Add or update tests in `packages/ui/src/lib` alongside
   the component you touched.
3. Run the checks locally before pushing:

   ```bash
   pnpm run lint        # prettier + eslint + TODO format
   pnpm run typecheck   # svelte-check for library and docs
   pnpm run test        # vitest (unit + browser)
   pnpm run build       # package the library
   ```

   After a change to a prop or to its JSDoc, run `pnpm run docs:api` to make
   the API tables of the documentation site again.

   The tests run in Chromium. To run them in WebKit or Firefox, set
   `TEST_BROWSER`, for example
   `cd packages/ui && TEST_BROWSER=webkit pnpm exec vitest run src/lib/internal/floating`.
   Install the browser first with `pnpm exec playwright install webkit firefox`.
   CI runs the positioning tests and the editor tests in these two browsers.
   `TEST_DEVICE=android` (with Chromium) or `TEST_DEVICE=iphone` (with WebKit) gives
   the browser the user agent of a phone. CI runs the editor tests with both.

   The `Editor on Android` workflow types in the composer with the on-screen keyboard
   of an Android emulator. It runs when the composer, the mention or their editor
   changes, and one time each week. The scenarios are in
   `packages/ui/src/device/android.mjs`.

4. Add a changeset describing your change (see below).
5. Open a pull request against `main`.

You can also run `pnpm run pr`, which formats, validates, creates/updates a
changeset, commits, pushes, and opens/updates the PR for you.

## Changesets

Any change to `packages/ui/src/**` requires a changeset — CI enforces this.

```bash
pnpm exec changeset
```

Pick the bump type (patch / minor / major) and write a short, user-facing
summary.

The versions follow semantic versioning. When you merge to `main`, the
`.github/workflows/release.yml` workflow starts and does one of these two
operations:

- If changesets are present, it pushes a `changeset-release/main` branch with
  the new version and the changelog. Merge that branch to publish.
- If no changesets are present, it publishes the package to npm and pushes the
  tag.

The job that publishes does not install the dependencies. It sends to npm the
file that a different job built with a read-only token. Keep the two apart, and
write each action with the full SHA of its commit.

A change that touches only `docs/` does not change a version. It only deploys
the site again. After a release, run `pnpm run docs:releases` to update the
releases page of the documentation site.

## Coding conventions

- Match existing component structure, accessibility patterns, and public API
  shape. New components should follow the conventions of existing ones.
- Keep components accessible (keyboard navigation, ARIA, focus management).
- Formatting is handled by Prettier; do not hand-format.

## Benchmarks

Each public export of `@human-kit/ui` has a benchmark. A new component needs two things:

1. The demo `bench/demos/<name>.svelte`. It imports the component from its subpath. A change of
   its `tick` prop changes props of the component.
2. Its entry in `bench/components.mjs`, with the main interaction of the component.

`pnpm run lint` fails until both exist. If an export needs no benchmark, write the reason in
`bench/waivers.json`.

CI compares the weight and the DOM of each pull request with the last version on npm. The release
workflow also compares the memory, the CPU time and the server render. A version with a
regression is not published.

Only the owner of the project accepts a regression, with an entry in `bench/accepted.json`. Do
not add an entry there, and do not raise a number in `bench/budgets.json`, without the decision
of the owner.

`bench/README.md` has the commands, the metrics and the rules of the gate.

## Documentation style

Every sentence a reader sees is written in **ASD-STE100** (Simplified Technical
English). That is the docs site (`docs/src/content/**`), the landing page copy,
both top-level READMEs, all 107 part READMEs under `packages/ui/src/lib/**`, and
the JSDoc on every prop — the JSDoc ships in the `.d.ts` files, so it is what an
editor shows on hover. It also covers the prose you write **about** the work: PR
titles and bodies, and comments on issues and PRs.

The rules:

- Active voice, simple tenses (present, past, future), no `-ing` forms unless
  the word is a technical name.
- One idea per sentence. At most 20 words in an instruction, 25 in a
  description, and 6 sentences in a paragraph.
- Keep the articles. `Put the items in the group`, never `Put items in group`.
- The same word for the same thing every time — no synonyms for variety. One
  verb per concept: a component **makes** an element, **holds** state,
  **controls** behaviour, **shows** state in a data attribute, **sets** an
  attribute. Not renders/owns/manages/exposes/wires.
- Vertical lists for anything with more than two conditions.
- No metaphors, no idioms, no jargon that the page does not define.
- No contractions.

`pnpm run lint` runs `scripts/check-ste.mjs`, and CI runs `pnpm run lint`, so
prose that breaks the mechanical rules cannot merge. The check is not a proof of
conformance: the ASD-STE100 dictionary is licensed and is not in this repo, so
the script guards sentence length and a deny-list of words that were in these
files before the rewrite. Read the header of that file before you add or remove
an entry.

Three things are deliberately **not** in STE:

- The frontmatter `description` of a docs page. It is the meta description in
  search results, and STE forbids most of what makes a snippet read well.
- Code samples, and the demo sources under `docs/src/content/*/demos`.
- Commit messages, which stay as they are — they are written for the history,
  not for a reader of the product.

Two files hold the tools for a bulk rewrite: `scripts/ste-api-dump.mjs` prints
every distinct description with where it is written, and
`scripts/ste-api-apply.mjs` applies a `[{ from, to }]` list to both the JSDoc and
`api.json`. A description of a data attribute or of a part lives **only** in
`docs/src/content/<component>/api.json`; `hk-extract-api` keeps it and fills in
only an empty one.

## TODO files

Every `*TODO.md` in the repo uses one checklist format, validated by
`pnpm run todo:check` (which `pnpm run lint` also runs, so a malformed line
fails CI).

Each item carries, in order: status (`[ ]` / `[x]`), MoSCoW priority
(`[M]` / `[S]` / `[C]` / `[W]`), execution priority (`[P0]`–`[P3]`), area,
owner, target, and a short English description:

```markdown
- [ ] [M][P0][Area: Accessibility][Owner: @username][Target: 2026-04-30] Ensure keyboard trap works in nested dialogs.
```

## Reporting bugs and requesting features

Open an issue using the provided templates. For security issues, follow
[SECURITY.md](./SECURITY.md) instead of opening a public issue.
