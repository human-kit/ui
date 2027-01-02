# The benchmark of @human-kit/ui

Each component has a benchmark, each published version has a stored result, and a release that
makes a component worse stops before it reaches npm.

## Commands

```bash
pnpm run bench compare --base npm:latest --head packages/ui   # build the package first
pnpm run bench backfill --versions all --metrics weight,dom,ram
pnpm run bench:report      # bench/out/report.html and report.md
pnpm run bench:check       # each export has a demo or a waiver (part of `pnpm run lint`)
pnpm run bench:test        # the unit tests
node bench/check-release.mjs <version>
pnpm run bench budgets --from 1.23.2   # the budgets that this version would give
```

A build is `npm:<version>`, `npm:latest`, a `.tgz` of `pnpm pack`, or a package folder with
`dist/`. The browser is the Chromium of Playwright. No server listens: the pages are served from
memory.

Options of `compare` and `backfill`:

- `--only button,menu`: only these components.
- `--metrics weight,dom,ram,leak,cpu,ssr`: only these groups.
- `--shard 2/8`: one part of the components.
- `--rounds 7`: the rounds of each timing. With fewer than 7, no timing can fail.
- `--jobs 4`: the builds that run in parallel. Timings never run in parallel.

`compare` also takes `--out` (the result as JSON), `--summary` (Markdown), `--version` and
`--no-gate`.

## What is measured

| group    | values                                                                         |
| -------- | ------------------------------------------------------------------------------ |
| `weight` | net gzip, net brotli and own minified bytes of the demo                        |
| `dom`    | elements and listeners of one copy                                             |
| `ram`    | heap after the mount of the copies                                             |
| `leak`   | heap, DOM nodes and listeners that stay after repeated mount, use and unmount  |
| `cpu`    | mount, update, interaction (cold and warm, 4x slower CPU), script time at rest |
| `ssr`    | time of the server render and bytes of HTML                                    |

The net weight is the weight of the demo minus the weight of the same demo with the library
swapped for stubs, so the markup and the data of the demo do not count. The Svelte runtime that
only the library needs does count.

Machines differ. Each run also times `demos/_calibration.svelte`, which does not use the
library, and the history keeps each timing as measured and divided by it. Only timings of one
run are compared by the gate.

## The gate

| values                 | a component fails when                                             |
| ---------------------- | ------------------------------------------------------------------ |
| weight                 | more than 2 % and more than 0.1 kB heavier                         |
| heap                   | more than 5 % (and 64 kB) more                                     |
| elements and listeners | any increase                                                       |
| leak                   | any growth above the noise of the measurement                      |
| server HTML            | more than 5 % more                                                 |
| timings                | the median is more than 10 % and an absolute floor worse, p < 0.01 |
| budget                 | the net gzip weight is over its number in `budgets.json`           |

A timing or a leak that looks worse is measured again on its own. It fails only when the second
measurement says the same, and is a warning otherwise. The test is an exact Mann-Whitney U.

### Budgets

`budgets.json` holds the largest net gzip weight of a component, in bytes:
`{ "button": 5500 }`. The owner of the project writes it.

```bash
pnpm run bench budgets --from <version in history/ or result file> --slack 2%
```

It prints each budget as the measured weight plus the slack (2 % without the option), and writes
nothing without `--write`. It lowers an existing budget, and raises one only with `--raise`.

### Accepted regressions

`accepted.json` is how the owner accepts a loss. An entry covers one component, one metric or
the whole weight, one version and one amount:

```json
{
	"component": "button",
	"metric": "weight",
	"version": "1.24.0",
	"upTo": "8%",
	"reason": "The button got a loading state.",
	"approvedBy": "<owner>"
}
```

`metric` is the id of one metric, such as `weight.gzip`, or `weight` for the net gzip, the net
brotli and the own code together. `upTo` is a growth in the unit of the metric (bytes,
milliseconds, elements) or a percent such as `"8%"`. A timing takes a percent. With `weight`,
each of the three must be within `upTo` on its own. A number is bytes for each of them, and the
growth of the own code is usually the largest.

**Agents must never add entries to `accepted.json`, or write `budgets.json`, on their own.** An agent
reports the regression, and the owner decides.

## A new component

1. Add `demos/<name>.svelte`. It imports the component from `@human-kit/ui/<name>`, by name,
   and takes `let { tick = 0 } = $props();`. A change of `tick` must change props of the
   component: that is the update measurement.
2. Add its entry to `components.mjs`: the copies to mount and the main interaction.

`pnpm run lint` fails until both exist, or until `waivers.json` says why the export needs no
benchmark. A version on npm that does not have a component, or a part of it that the demo uses,
stores it as `absent`, never as zero. An old version ignores a prop that it does not know: set
`since` in the entry when that makes its result wrong.

## Growth that no release fails

The gate compares with the version before, so 1.9 % in each release never fails it. The report
has a column "best so far": the lowest value of each component in the history, its version, and
the distance of the latest version. `report.md` lists the components that are above it by more
than the weight rule. Budgets are how the owner stops this growth.

## A new toolchain

A new major version of Vite or of Svelte changes the weight of every component with no change in
the library.

- The gate builds both sides in one run with one toolchain, thus the new toolchain changes both.
- A history file keeps its toolchain. Across a break the report compares nothing: a dark line
  marks it, and "best so far" starts again there. A history file never holds the values of two
  toolchains.
- Budgets are bytes of one toolchain (`$toolchain` in `budgets.json`). On another one every run
  fails until the owner sets them again, from a result of the new toolchain, with `--raise`.

To compare old versions on the new toolchain, measure them again: run the `Bench` workflow
(`backfill`, with `fresh`), or `backfill --history <empty folder>`, and replace the files of
`history/` with the result. The files of releases lose their verdicts, which stay in git.

## History and releases

`history/<version>.json` has one line for each component, and the verdict against the version
before. Backfilled files compare only the values that do not depend on the machine
(`fromHistory: true`): they inform, and cannot allow a release.

The flow of a release:

1. A pull request measures `weight` and `dom` against the last version on npm (`Bench` in CI).
2. While changesets wait on `main`, `release.yml` measures all groups in 8 shards and puts
   `history/<version>.json` in the release commit. The summary of the run shows the verdict.
3. `Release benchmark` is red on the release pull request while a regression is not accepted.
   An entry in `accepted.json` on `main` starts the benchmark again.
4. The publish refuses a version with no complete history file, with a source that changed after
   the benchmark, or with a regression that is not accepted.

To publish against the benchmark, run the Release workflow by hand with
`bench_override_reason`. The reason stays in the summary of the run.

A branch that corrects a published version has no history file. Run the `Bench` workflow on it
(compare, with that version as `base`), commit `history.json` of the artifact as
`history/<version>.json`, or publish with the override.

Pushes of the workflow token start no workflow. Thus the checks of the release pull request run
when a person opens it or pushes to it, not when the workflow makes the branch again. The publish
checks the file in all cases.

### Backfill of the timings

The weight, DOM and heap of all versions can be measured on any machine. For the timings, run
the `Bench` workflow (`backfill`) with a range of versions: all versions at once do not fit in
the time limit of a job. Commit the files of the artifact `bench-history`.

## Layout

- `core/`: statistics, gate, history, budgets and report. Generic over the subject and the
  metric, with no import from outside: another repository can copy the folder.
- `lib/`: what is specific to this package: builds, browser, server render.
- `demos/`, `components.mjs`, `metrics.mjs`: what is measured.
- `run.mjs`, `report.mjs`, `check-coverage.mjs`, `check-release.mjs`: the commands.
