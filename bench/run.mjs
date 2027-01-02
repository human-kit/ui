#!/usr/bin/env node
// The benchmark of the package.
//
//   node bench/run.mjs compare --base npm:latest --head packages/ui
//   node bench/run.mjs backfill --versions all --metrics weight,dom,ram
//   node bench/run.mjs merge --in <folder of partial results> --out <file> --summary <file>
//   node bench/run.mjs merge-history --in <folder of history files>
//   node bench/run.mjs budgets --from <version or result file> [--slack 2%] [--raise] [--write]
//
// See bench/README.md. The two merge commands and `budgets` need no installed package: the jobs of CI that
// run them do not install.

import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
	assess,
	compareVersions,
	emptyHistory,
	isStable,
	judge,
	listHistory,
	loadBudgetLine,
	loadBudgets,
	median,
	mergeHistory,
	parseSlack,
	proposeBudgets,
	readHistory,
	sameLine,
	serializeBudgets,
	serializeHistory,
	toolchainLine,
	verdictMarkdown,
	writeHistory
} from './core/index.mjs';
import { names as allNames } from './components.mjs';
import { GROUPS, metrics } from './metrics.mjs';
import { buildCells, confirm, notable, suspects } from './lib/compare.mjs';
import { limits } from './lib/files.mjs';
import {
	headCommit,
	machine,
	releaseVersion,
	sourceTree,
	tagCommit,
	toolchain
} from './lib/meta.mjs';
import { BENCH, HISTORY, PACKAGE_DIR, ROOT } from './lib/paths.mjs';
import { judgeStored } from './lib/release.mjs';
import { defaultJobs } from './lib/pool.mjs';
import { published, resolveSubject } from './lib/subject.mjs';

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		base: { type: 'string', default: 'npm:latest' },
		head: { type: 'string', default: PACKAGE_DIR },
		only: { type: 'string' },
		metrics: { type: 'string' },
		shard: { type: 'string' },
		rounds: { type: 'string', default: '7' },
		jobs: { type: 'string' },
		versions: { type: 'string', default: 'all' },
		force: { type: 'boolean', default: false },
		version: { type: 'string' },
		in: { type: 'string' },
		out: { type: 'string' },
		summary: { type: 'string' },
		history: { type: 'string', default: HISTORY },
		'no-gate': { type: 'boolean', default: false },
		from: { type: 'string' },
		slack: { type: 'string', default: '2%' },
		raise: { type: 'boolean', default: false },
		write: { type: 'boolean', default: false }
	}
});

const log = (line) => console.error(line);
const list = (text) =>
	text
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);

function selectedGroups(fallback) {
	const groups = options.metrics ? list(options.metrics) : fallback;
	const unknown = groups.find((group) => !GROUPS.includes(group));
	if (unknown) throw new Error(`unknown metrics "${unknown}": choose from ${GROUPS.join(', ')}`);
	return GROUPS.filter((group) => groups.includes(group));
}

function selectedNames() {
	let names = allNames;
	if (options.only) {
		names = list(options.only);
		const unknown = names.find((name) => !allNames.includes(name));
		if (unknown) throw new Error(`there is no component "${unknown}" in bench/components.mjs`);
	}
	if (!options.shard) return names;
	const [index, total] = options.shard.split('/').map(Number);
	if (!(index >= 1 && index <= total)) throw new Error('--shard is i/n, with 1 <= i <= n');
	return names.filter((_, position) => position % total === index - 1);
}

function positive(name, fallback) {
	if (options[name] === undefined) return fallback;
	const value = Number(options[name]);
	if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} must be a positive number`);
	return value;
}

function output(file, text) {
	mkdirSync(dirname(resolve(file)), { recursive: true });
	writeFileSync(file, text);
}

// ------------------------------------------------------------------------------------ compare

async function compare() {
	const { createSession, historyEntry } = await import('./lib/session.mjs');
	const groups = selectedGroups(GROUPS);
	const names = selectedNames();
	const rounds = positive('rounds', 7);
	const timed = groups.includes('cpu') || groups.includes('ssr');
	if (timed && rounds < 7) log('warning: with fewer than 7 rounds a timing cannot fail');

	const base = resolveSubject(options.base);
	const head = resolveSubject(options.head);
	const version = options.version ?? releaseVersion(head, base);
	log(
		`comparing ${options.base} (${base.version}) with ${head.spec === PACKAGE_DIR ? 'packages/ui' : head.spec} (${version})`
	);

	const sides = [
		{ key: 'base', subject: base },
		{ key: 'head', subject: head }
	];
	const session = createSession({ jobs: positive('jobs', defaultJobs()), log });
	let result;
	let cells;
	try {
		result = await session.measure({ sides, names, groups, rounds });
		cells = buildCells(names, groups, result.entries.base, result.entries.head);

		// A timing that looks worse is measured again on its own before it can fail.
		const again = [];
		for (const [group, components] of suspects(cells)) {
			log(`measuring again: ${group} of ${[...components].join(', ')}`);
			const second = await session.measure({
				sides,
				names: [...components],
				groups: [group],
				rounds
			});
			again.push(...buildCells([...components], [group], second.entries.base, second.entries.head));
		}
		cells = confirm(cells, again);
	} finally {
		await session.close();
	}

	const verdict = assess({ cells, metrics, ...limits(), version, toolchain: toolchain() });
	const markdown = verdictMarkdown(
		{ ...verdict, version, against: base.version },
		metrics,
		options.shard ? `Benchmark, shard ${options.shard}` : 'Benchmark'
	);
	console.log(markdown);

	if (options.out) {
		const components = Object.fromEntries(
			names.map((name) => [name, historyEntry(result.entries.head[name], result.calibration)])
		);
		output(
			options.out,
			JSON.stringify({
				version,
				against: base.version,
				groups,
				names,
				machine: machine(),
				toolchain: toolchain(),
				calibration: result.calibration,
				components,
				cells: notable(cells)
			})
		);
	}
	if (options.summary) output(options.summary, markdown);
	if (verdict.status === 'fail' && !options['no-gate']) process.exitCode = 1;
}

// -------------------------------------------------------------------------------------- merge

// Puts the shards of one comparison together into the history file of the version.
function merge() {
	if (!options.in || !options.out) throw new Error('merge needs --in and --out');
	const files = readdirSync(options.in, { recursive: true })
		.map(String)
		.filter((file) => file.endsWith('.json'))
		.sort();
	const parts = files.map((file) => JSON.parse(readFileSync(join(options.in, file), 'utf8')));
	if (!parts.length) throw new Error(`no partial results in ${options.in}`);
	const [first] = parts;
	if (parts.some((part) => part.version !== first.version || part.against !== first.against)) {
		throw new Error('the partial results are not of one comparison');
	}

	const components = Object.assign({}, ...parts.map((part) => part.components));
	const cells = parts.flatMap((part) => part.cells);
	const calibration = {};
	for (const key of ['browser', 'ssr']) {
		const found = parts.map((part) => part.calibration[key]).filter((value) => value != null);
		if (found.length) calibration[key] = median(found);
	}
	const complete =
		allNames.every((name) => name in components) &&
		parts.every((part) => GROUPS.every((group) => part.groups.includes(group)));

	const verdict = judgeStored({
		components,
		cells,
		metrics,
		...limits(),
		toolchain: first.toolchain,
		version: first.version
	});
	const history = {
		...emptyHistory(first.version),
		date: new Date().toISOString(),
		commit: headCommit(),
		machine: first.machine,
		toolchain: first.toolchain,
		calibration,
		components,
		verdict: {
			against: first.against,
			status: verdict.status,
			complete,
			sourceTree: sourceTree(),
			cells: [...verdict.failures, ...verdict.accepted, ...verdict.warnings, ...verdict.improved]
		}
	};
	output(options.out, serializeHistory(history));

	const markdown = verdictMarkdown(
		{ ...verdict, version: first.version, against: first.against, complete },
		metrics
	);
	console.log(markdown);
	if (options.summary) output(options.summary, markdown);
	if (process.env.GITHUB_OUTPUT) {
		appendFileSync(
			process.env.GITHUB_OUTPUT,
			`version=${first.version}\nstatus=${verdict.status}\n`
		);
	}
}

// ----------------------------------------------------------------------------------- backfill

function selectedVersions(all) {
	if (options.versions === 'all') return all;
	const range = options.versions.match(/^(.+)\.\.(.+)$/);
	if (range) {
		return all.filter(
			(v) => compareVersions(v, range[1]) >= 0 && compareVersions(v, range[2]) <= 0
		);
	}
	const chosen = list(options.versions);
	const unknown = chosen.find((version) => !all.includes(version));
	if (unknown) throw new Error(`${unknown} is not a stable version on npm`);
	return all.filter((version) => chosen.includes(version));
}

// What is still to measure: a value, an error or an absence that is stored already stays.
function pending(history, names, groups) {
	return names.filter((name) => {
		const entry = history.components[name];
		if (options.force || !entry) return true;
		if (entry.absent) return false;
		return groups.some(
			(group) =>
				!entry.errors?.[group] &&
				!Object.keys(entry.values).some((metric) => metric.startsWith(`${group}.`))
		);
	});
}

// The verdicts of the backfilled files, from their stored values. Only what does not depend on
// the machine can be compared across two runs; a verdict of a real comparison is kept.
function recomputeVerdicts(dir) {
	const versions = listHistory(dir);
	const comparable = metrics.filter((metric) => metric.kind !== 'timing' && metric.gate !== false);
	for (let i = 1; i < versions.length; i += 1) {
		const history = readHistory(dir, versions[i]);
		if (history.verdict && !history.verdict.fromHistory) continue;
		const previous = readHistory(dir, versions[i - 1]);
		if (!sameLine(toolchainLine(previous.toolchain), toolchainLine(history.toolchain))) {
			const against = previous.version;
			history.verdict = { against, status: 'not compared', fromHistory: true, cells: [] };
			writeHistory(dir, history);
			continue;
		}
		const cells = [];
		for (const [name, entry] of Object.entries(history.components)) {
			const before = previous.components[name];
			if (entry.absent || !before || before.absent) continue;
			for (const metric of comparable) {
				const [a, b] = [before.values[metric.id], entry.values[metric.id]];
				if (a == null || b == null) continue;
				const result = judge(metric, a, b);
				if (result.status === 'fail' || result.status === 'improved') {
					cells.push({ component: name, metric: metric.id, ...result });
				}
			}
		}
		history.verdict = {
			against: previous.version,
			status: cells.some((cell) => cell.status === 'fail') ? 'fail' : 'pass',
			fromHistory: true,
			cells
		};
		writeHistory(dir, history);
	}
}

async function backfill() {
	const { createSession, historyEntry } = await import('./lib/session.mjs');
	const groups = selectedGroups(['weight', 'dom', 'ram']);
	const names = selectedNames();
	const rounds = positive('rounds', 7);
	const dir = options.history;
	const { versions, time } = published();
	const session = createSession({ jobs: positive('jobs', defaultJobs()), log });
	try {
		for (const version of selectedVersions(versions)) {
			const history = readHistory(dir, version) ?? emptyHistory(version);
			const todo = pending(history, names, groups);
			if (!todo.length) continue;
			// Said before the measurement, which takes long.
			const [was, now] = [history.toolchain, toolchain()].map((t) => toolchainLine(t));
			if (!options.force && Object.keys(history.components).length && !sameLine(was, now)) {
				throw new Error(
					`${version} was measured with ${was}, and this is ${now}: pass --force with all its groups, or an empty --history`
				);
			}
			const started = Date.now();
			const subject = resolveSubject(`npm:${version}`);
			const result = await session.measure({
				sides: [{ key: 'head', subject }],
				names: todo,
				groups,
				rounds
			});
			const entries = result.entries.head;
			writeHistory(
				dir,
				mergeHistory(history, {
					date: time[version],
					commit: tagCommit(version),
					machine: machine(),
					toolchain: toolchain(),
					calibration: Object.keys(result.calibration).length
						? { ...history.calibration, ...result.calibration }
						: null,
					components: Object.fromEntries(
						todo.map((name) => [name, historyEntry(entries[name], result.calibration)])
					)
				})
			);
			const absent = todo.filter((name) => entries[name].absent).length;
			const broken = todo.filter((name) => Object.keys(entries[name].errors ?? {}).length).length;
			log(
				`${version}: ${todo.length - absent} measured, ${absent} absent, ${broken} with errors, ${((Date.now() - started) / 1000).toFixed(0)} s`
			);
		}
	} finally {
		await session.close();
	}
	recomputeVerdicts(dir);
	log(`history in ${relative(ROOT, resolve(dir)) || '.'}`);
}

// Puts together the history files of a backfill that ran in shards. `--in` has one folder per
// shard.
function mergeShards() {
	if (!options.in) throw new Error('merge-history needs --in');
	const files = readdirSync(options.in, { recursive: true })
		.map(String)
		.filter((file) => /^\d+\.\d+\.\d+\.json$/.test(basename(file)))
		.sort();
	for (const file of files) {
		const shard = JSON.parse(readFileSync(join(options.in, file), 'utf8'));
		const history = readHistory(options.history, shard.version) ?? emptyHistory(shard.version);
		// The verdict of a shard is of a part of the components: it is computed again below.
		writeHistory(options.history, mergeHistory(history, { ...shard, verdict: null }));
	}
	recomputeVerdicts(options.history);
	log(`${files.length} files merged`);
}

// ------------------------------------------------------------------------------------ budgets

// The budgets that a measurement would give. Only the owner of the project writes them.
function budgets() {
	if (!options.from) throw new Error('budgets needs --from <version or result file>');
	const source = isStable(options.from)
		? readHistory(options.history, options.from)
		: JSON.parse(readFileSync(options.from, 'utf8'));
	if (!source?.components) throw new Error(`there is no result in ${options.from}`);
	const file = join(BENCH, 'budgets.json');
	const line = toolchainLine(source.toolchain);
	const result = proposeBudgets({
		components: source.components,
		metrics,
		budgets: loadBudgets(file),
		slack: parseSlack(options.slack),
		raise: options.raise,
		line,
		budgetLine: loadBudgetLine(file)
	});

	console.log(`Budgets of ${result.metric} in bytes, from ${options.from} plus ${options.slack}\n`);
	console.log('| component | measured | budget now | budget | |');
	console.log('|---|---:|---:|---:|---|');
	for (const change of result.changes) {
		const note = {
			new: 'new',
			same: '',
			lowered: 'lower',
			raised: 'higher',
			kept: `kept: ${change.proposed} needs --raise`
		}[change.status];
		console.log(
			`| ${change.component} | ${change.value} | ${change.current ?? ''} | ${change.budget} | ${[note, change.over ? 'OVER' : ''].filter(Boolean).join(', ')} |`
		);
	}

	if (!options.write) {
		log('\nNothing was written. --write writes bench/budgets.json.');
		return;
	}
	writeFileSync(file, serializeBudgets(result.budgets, './budgets.schema.json', line));
	log(`\n${relative(ROOT, file)} written`);
}

const commands = { compare, merge, backfill, budgets, 'merge-history': mergeShards };
const command = commands[positionals[0]];
if (!command) {
	console.error(`usage: node bench/run.mjs ${Object.keys(commands).join(' | ')} [options]`);
	process.exit(2);
}
await command();
