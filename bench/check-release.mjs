#!/usr/bin/env node
// Stops a release whose benchmark is missing or worse than the last published version.
//
//   node bench/check-release.mjs <version>
//
// BENCH_OVERRIDE_REASON (the `bench_override_reason` input of the Release workflow) publishes
// anyway and records why.

import { appendFileSync } from 'node:fs';
import { readHistory, verdictMarkdown } from './core/index.mjs';
import { metrics } from './metrics.mjs';
import { limits } from './lib/files.mjs';
import { sourceTree } from './lib/meta.mjs';
import { HISTORY } from './lib/paths.mjs';
import { releaseCheck } from './lib/release.mjs';
import { published } from './lib/subject.mjs';

const version = process.argv[2];
if (!version) {
	console.error('usage: node bench/check-release.mjs <version>');
	process.exit(2);
}

const summary = (text) => {
	console.log(text);
	if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
};

if (published().versions.includes(version)) {
	summary(`\`${version}\` is on npm already: nothing to check.`);
	process.exit(0);
}

const { ok, reasons, verdict } = releaseCheck({
	history: readHistory(HISTORY, version),
	version,
	sourceTree: sourceTree(),
	metrics,
	...limits()
});

if (verdict) summary(verdictMarkdown(verdict, metrics, `Benchmark of ${version}`));

const override = process.env.BENCH_OVERRIDE_REASON?.trim();
if (ok) summary(`The benchmark of \`${version}\` allows the release.`);
else if (override) {
	summary(
		`⚠️ **Published against the benchmark.** Reason given: ${override.replaceAll('\n', ' ')}\n\n${reasons.map((r) => `- ${r}`).join('\n')}`
	);
	console.log('::warning::Release published against the benchmark (bench_override_reason).');
} else {
	summary(`❌ **The benchmark stops this release.**\n\n${reasons.map((r) => `- ${r}`).join('\n')}`);
	process.exit(1);
}
