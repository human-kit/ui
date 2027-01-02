#!/usr/bin/env node
// The report of the history: one HTML file without external requests, and a Markdown summary.
//
//   node bench/report.mjs [--history <folder>] [--out <folder>]

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { listHistory, readHistory, reportHtml, reportMarkdown } from './core/index.mjs';
import { metrics } from './metrics.mjs';
import { HISTORY, OUT, PACKAGE, ROOT } from './lib/paths.mjs';

const { values } = parseArgs({
	options: {
		history: { type: 'string', default: HISTORY },
		out: { type: 'string', default: OUT }
	}
});

const histories = listHistory(values.history).map((version) =>
	readHistory(values.history, version)
);
if (!histories.length) throw new Error(`no history in ${values.history}`);

const title = `${PACKAGE} benchmarks`;
mkdirSync(values.out, { recursive: true });
for (const [name, text] of [
	['report.html', reportHtml({ title, histories, metrics })],
	['report.md', reportMarkdown({ title, histories, metrics })]
]) {
	const file = join(values.out, name);
	writeFileSync(file, text);
	console.log(relative(ROOT, file));
}
