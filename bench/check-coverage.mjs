#!/usr/bin/env node
// Fails when a public export of the package has no benchmark and no waiver.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { components, coversOf } from './components.mjs';
import { coverageProblems } from './lib/coverage.mjs';
import { BENCH, DEMOS, PACKAGE_DIR } from './lib/paths.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

// The parts of the chart are read from its source: they are not exports of their own.
const partsSource = readFileSync(
	join(PACKAGE_DIR, 'src', 'lib', 'chart', 'index.parts.ts'),
	'utf8'
);
const chartParts = [...partsSource.matchAll(/default as (\w+)/g)].map((match) => match[1]);

const problems = coverageProblems({
	exports: Object.keys(json(join(PACKAGE_DIR, 'package.json')).exports),
	chartParts,
	components: Object.fromEntries(
		Object.keys(components).map((name) => [name, { covers: coversOf(name) }])
	),
	demos: Object.fromEntries(
		readdirSync(DEMOS)
			.filter((file) => file.endsWith('.svelte') && !file.startsWith('_'))
			.map((file) => [file.slice(0, -'.svelte'.length), readFileSync(join(DEMOS, file), 'utf8')])
	),
	waivers: json(join(BENCH, 'waivers.json')).waivers
});

if (problems.length) {
	console.error(`Benchmark coverage: ${problems.length} problem(s)\n`);
	for (const problem of problems) console.error(`- ${problem}`);
	process.exit(1);
}
console.log(`Benchmark coverage: ${Object.keys(components).length} demos cover every export.`);
