import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	acceptedFor,
	assess,
	bestSoFar,
	bumpVersion,
	compareVersions,
	confirmSuspect,
	emptyHistory,
	judge,
	listHistory,
	mannWhitney,
	median,
	mergeHistory,
	overBudget,
	parseAccepted,
	parseBudgets,
	parseSlack,
	proposeBudgets,
	readHistory,
	regressions,
	reportHtml,
	reportMarkdown,
	serializeBudgets,
	serializeHistory,
	toolchainLine,
	verdictMarkdown,
	writeHistory
} from './index.mjs';

const weight = {
	id: 'weight.gzip',
	kind: 'weight',
	unit: 'B',
	label: 'gzip',
	group: 'weight',
	budget: true
};
const heap = { id: 'ram.heap', kind: 'heap', unit: 'MB-from-B', label: 'heap', group: 'ram' };
const elements = { id: 'dom.elements', kind: 'count', unit: '', label: 'elements', group: 'dom' };
const leak = {
	id: 'leak.nodes',
	kind: 'leak',
	unit: '',
	label: 'leaked nodes',
	group: 'leak',
	noise: 2
};
const bytes = { id: 'ssr.bytes', kind: 'output', unit: 'B', label: 'HTML', group: 'ssr' };
const mount = {
	id: 'cpu.mount',
	kind: 'timing',
	unit: 'ms',
	label: 'mount',
	group: 'cpu',
	floor: 1
};
const metrics = [weight, heap, elements, leak, bytes, mount];

const samples = (start, step = 0.1) => ({
	samples: Array.from({ length: 7 }, (_, i) => start + i * step)
});

test('median skips what is not a number', () => {
	assert.equal(median([3, null, 1, 2, NaN]), 2);
	assert.equal(median([4, 1, 2, 3]), 2.5);
	assert.equal(median([]), null);
});

test('mannWhitney is exact for two separated samples', () => {
	const { u, p } = mannWhitney([1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14]);
	assert.equal(u, 0);
	// Only the two most extreme of the C(14, 7) = 3432 splits are as extreme.
	assert.ok(Math.abs(p - 2 / 3432) < 1e-12);
});

test('mannWhitney gives 1 for the same samples, ties included', () => {
	assert.equal(mannWhitney([5, 5, 5], [5, 5, 5]).p, 1);
	assert.equal(mannWhitney([1, 2, 3], [1, 2, 3]).p, 1);
	assert.equal(mannWhitney([], [1]).p, 1);
});

test('versions sort as numbers, and a prerelease comes first', () => {
	assert.ok(compareVersions('1.9.0', '1.10.0') < 0);
	assert.ok(compareVersions('1.0.0-beta.1', '1.0.0') < 0);
	assert.equal(compareVersions('1.2.3', '1.2.3'), 0);
	assert.equal(bumpVersion('1.2.3', 'minor'), '1.3.0');
	assert.equal(bumpVersion('1.2.3', 'patch'), '1.2.4');
});

test('weight fails only above both 2 % and 0.1 kB', () => {
	assert.equal(judge(weight, 1000, 1090).status, 'pass'); // 9 %, but under 0.1 kB
	assert.equal(judge(weight, 10000, 10150).status, 'pass'); // 0.15 kB, but under 2 %
	assert.equal(judge(weight, 10000, 10201).status, 'fail');
	assert.equal(judge(weight, 10000, 9000).status, 'improved');
});

test('heap, counts, leaks and output bytes', () => {
	assert.equal(judge(heap, 10e6, 10.4e6).status, 'pass');
	assert.equal(judge(heap, 10e6, 10.6e6).status, 'fail');
	assert.equal(judge(heap, 100e3, 130e3).status, 'pass'); // under the absolute floor
	assert.equal(judge(elements, 5, 6).status, 'fail');
	assert.equal(judge(elements, 5, 5).status, 'pass');
	assert.equal(judge(leak, 0, 2).status, 'pass');
	assert.equal(judge(leak, 0, 3).status, 'fail');
	assert.equal(judge(leak, 100, 101).status, 'pass');
	assert.equal(judge(bytes, 1000, 1040).status, 'pass');
	assert.equal(judge(bytes, 1000, 1060).status, 'fail');
});

test('a missing side is never read as zero', () => {
	assert.equal(judge(weight, null, 500).status, 'new');
	assert.equal(judge(weight, 500, null).status, 'missing');
});

test('a timing needs the median, the floor and the significance', () => {
	assert.equal(judge(mount, samples(10), samples(12)).status, 'suspect');
	assert.equal(judge(mount, samples(10), samples(10.5)).status, 'pass'); // 5 %
	assert.equal(judge(mount, samples(1), samples(1.5)).status, 'pass'); // 50 %, under the floor
	// 20 % worse at the median, but the samples overlap.
	const noisy = [8, 9, 10, 12, 30, 31, 32];
	const worse = [8, 9, 12, 14, 29, 30, 33];
	assert.equal(judge(mount, { samples: noisy }, { samples: worse }).status, 'warn');
	assert.equal(judge(mount, samples(12), samples(10)).status, 'improved');
	assert.equal(judge({ ...mount, gate: false }, samples(10), samples(20)).status, 'info');
});

test('a suspect fails only when the second measurement agrees', () => {
	const first = judge(mount, samples(10), samples(12));
	assert.equal(confirmSuspect(first, judge(mount, samples(10), samples(12.5))).status, 'fail');
	assert.equal(confirmSuspect(first, judge(mount, samples(10), samples(10.1))).status, 'warn');
	assert.equal(confirmSuspect(first, null).status, 'warn');
});

const failed = {
	component: 'button',
	metric: 'weight.gzip',
	status: 'fail',
	base: 1000,
	head: 1300
};
const entry = {
	component: 'button',
	metric: 'weight.gzip',
	version: '1.1.0',
	upTo: 300,
	reason: 'a new prop',
	approvedBy: 'owner'
};

test('an accepted entry covers one version and one amount', () => {
	assert.ok(acceptedFor(failed, [entry], '1.1.0'));
	assert.equal(acceptedFor(failed, [entry], '1.1.1'), null);
	assert.equal(acceptedFor({ ...failed, head: 1301 }, [entry], '1.1.0'), null);
	assert.equal(acceptedFor({ ...failed, component: 'dialog' }, [entry], '1.1.0'), null);
	assert.ok(acceptedFor(failed, [{ ...entry, upTo: '30%' }], '1.1.0'));
	assert.equal(acceptedFor(failed, [{ ...entry, upTo: '29%' }], '1.1.0'), null);
});

test('assess turns an accepted failure into a pass, and back', () => {
	const cells = [failed];
	assert.equal(assess({ cells, metrics, version: '1.1.0' }).status, 'fail');
	const covered = assess({ cells, metrics, accepted: [entry], version: '1.1.0' });
	assert.equal(covered.status, 'pass');
	assert.equal(covered.accepted[0].approvedBy, 'owner');
	// A stored verdict is judged again: without the entry it fails once more.
	assert.equal(assess({ cells: covered.accepted, metrics, version: '1.1.0' }).status, 'fail');
});

test('a budget fails a component even when nothing got worse', () => {
	const cells = [
		{ component: 'button', metric: 'weight.gzip', status: 'pass', base: 900, head: 900 }
	];
	const result = assess({ cells, metrics, budgets: { button: 800 }, version: '1.1.0' });
	assert.equal(result.status, 'fail');
	assert.equal(result.failures[0].budget, 800);
	assert.equal(overBudget(cells, metrics, { button: 900 }).length, 0);
});

test('budgets and accepted entries with a mistake are errors', () => {
	assert.deepEqual(parseBudgets({ $schema: 'x', button: 100 }), { button: 100 });
	assert.throws(() => parseBudgets({ button: '100' }), /positive number/);
	assert.equal(parseAccepted({ accepted: [entry] }, metrics).length, 1);
	for (const [change, message] of [
		[{ reason: '' }, /reason/],
		[{ approvedBy: undefined }, /approvedBy/],
		[{ version: '1.x' }, /x\.y\.z/],
		[{ upTo: -1 }, /upTo/],
		[{ metric: 'weight.zip' }, /unknown metric/],
		[{ metric: 'cpu.mount' }, /percent/],
		[{ extra: 1 }, /unknown field/]
	]) {
		assert.throws(() => parseAccepted({ accepted: [{ ...entry, ...change }] }, metrics), message);
	}
});

const release = (version, values, extra = {}) => ({
	...emptyHistory(version),
	components: { button: { values } },
	...extra
});

test('history is written, read, merged and listed by version', () => {
	const dir = mkdtempSync(join(tmpdir(), 'bench-history-'));
	try {
		writeHistory(dir, release('1.10.0', { 'weight.gzip': 10 }));
		writeHistory(dir, release('1.9.0', { 'weight.gzip': 9 }));
		assert.deepEqual(listHistory(dir), ['1.9.0', '1.10.0']);
		const merged = mergeHistory(readHistory(dir, '1.9.0'), {
			calibration: { mount: 2 },
			components: {
				button: { values: { 'cpu.mount': { value: 4, relative: 2 } } },
				dialog: { absent: 'not exported' }
			},
			verdict: { against: '1.8.0', status: 'pass', complete: true, cells: [failed] }
		});
		writeHistory(dir, merged);
		const read = readHistory(dir, '1.9.0');
		assert.deepEqual(read, merged);
		assert.equal(read.components.button.values['weight.gzip'], 9);
		assert.equal(read.components.dialog.absent, 'not exported');
		assert.ok(readFileSync(join(dir, '1.9.0.json'), 'utf8').includes('"button": {'));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test('merging a history with itself changes no line', () => {
	const history = release('1.0.0', { 'weight.gzip': 1, 'dom.elements': 2 });
	assert.equal(serializeHistory(mergeHistory(history, history)), serializeHistory(history));
});

test('merge clears the error of a group that now has values', () => {
	const old = {
		...emptyHistory('1.0.0'),
		components: { a: { values: {}, errors: { dom: 'x', ssr: 'y' } } }
	};
	const merged = mergeHistory(old, { components: { a: { values: { 'dom.elements': 3 } } } });
	assert.deepEqual(merged.components.a.errors, { ssr: 'y' });
});

test('the report marks regressions against the last version that had the value', () => {
	const histories = [
		release('1.2.0', { 'weight.gzip': 2000 }),
		release('1.0.0', { 'weight.gzip': 1000 }),
		release('1.1.0', {})
	];
	const found = regressions(histories, metrics);
	assert.equal(found.length, 1);
	assert.deepEqual([found[0].version, found[0].against], ['1.2.0', '1.0.0']);
	const html = reportHtml({ title: 'Report </script>', histories, metrics });
	assert.ok(html.includes('color-scheme'));
	assert.ok(!/(src|href)=["']https?:/.test(html));
	assert.ok(html.includes('Report &lt;/script&gt;'));
	assert.match(reportMarkdown({ title: 'R', histories, metrics }), /\+1\.00 kB/);
});

test('a timing in the report is read against the calibration', () => {
	const histories = [
		release('1.0.0', { 'cpu.mount': { value: 10, relative: 2 } }),
		release('1.1.0', { 'cpu.mount': { value: 20, relative: 2 } })
	];
	assert.equal(regressions(histories, metrics).length, 0);
});

test('the summary of a verdict names what failed', () => {
	const verdict = { ...assess({ cells: [failed], metrics, version: '1.1.0' }), version: '1.1.0' };
	const text = verdictMarkdown(verdict, metrics);
	assert.match(text, /fail/);
	assert.match(text, /\| button \| gzip \| 1\.00 kB \| 1\.30 kB \|/);
});

const brotli = { ...weight, id: 'weight.brotli', label: 'brotli', budget: false };
const own = { ...weight, id: 'weight.own', label: 'own code', budget: false };
const withWeights = [weight, brotli, own, heap, elements, leak, bytes, mount];
const weightCell = (id, head) => ({ ...failed, metric: id, head });

test('an entry for the weight group covers each weight metric within its amount', () => {
	const group = { ...entry, metric: 'weight' };
	const cells = [
		weightCell('weight.gzip', 1200),
		weightCell('weight.brotli', 1300),
		weightCell('weight.own', 1301)
	];
	const amount = assess({ cells, metrics: withWeights, accepted: [group], version: '1.1.0' });
	assert.deepEqual(
		amount.accepted.map((c) => c.metric),
		['weight.gzip', 'weight.brotli']
	);
	assert.deepEqual(
		amount.failures.map((c) => c.metric),
		['weight.own']
	);

	const percent = { ...group, upTo: '30.1%' };
	const all = assess({ cells, metrics: withWeights, accepted: [percent], version: '1.1.0' });
	assert.equal(all.status, 'pass');
	assert.equal(all.accepted.length, 3);

	// It covers no other group, component or version.
	const dom = { ...failed, metric: 'dom.elements', base: 1, head: 2 };
	assert.equal(acceptedFor(dom, [group], '1.1.0', withWeights), null);
	assert.equal(
		acceptedFor({ ...cells[0], component: 'dialog' }, [group], '1.1.0', withWeights),
		null
	);
	assert.equal(acceptedFor(cells[0], [group], '1.2.0', withWeights), null);
	// An entry with the id of one metric still covers that metric alone.
	assert.ok(acceptedFor(cells[0], [entry], '1.1.0', withWeights));
	assert.equal(acceptedFor(weightCell('weight.own', 1100), [entry], '1.1.0', withWeights), null);
});

test('only a group made of weights can be named', () => {
	assert.equal(
		parseAccepted({ accepted: [{ ...entry, metric: 'weight' }] }, withWeights).length,
		1
	);
	for (const metric of ['dom', 'leak', 'cpu', 'ssr', 'nothing']) {
		assert.throws(
			() => parseAccepted({ accepted: [{ ...entry, metric }] }, withWeights),
			/unknown metric/
		);
	}
});

const grown = [
	release('1.0.0', { 'weight.gzip': 10000 }),
	release('1.1.0', { 'weight.gzip': 10190 }),
	release('1.2.0', { 'weight.gzip': 10380 }),
	release('1.3.0', { 'weight.gzip': 10570 })
];

test('growth that no release fails shows against the best so far', () => {
	// Each step is under 2 %.
	assert.equal(regressions(grown, metrics).length, 0);
	const [row] = bestSoFar(grown, metrics, 'weight.gzip');
	assert.deepEqual(
		[row.component, row.best, row.bestVersion, row.latest, row.delta, row.above],
		['button', 10000, '1.0.0', 10570, 570, true]
	);
	const text = reportMarkdown({ title: 'R', histories: grown, metrics });
	assert.match(text, /Above the best so far: gzip \(1\)/);
	assert.match(text, /\| button \| 10\.0 kB \| 1\.0\.0 \| 10\.6 kB \| \+570 B \(\+5\.7%\) \|/);
	assert.match(reportHtml({ title: 'R', histories: grown, metrics }), /best so far/);
});

test('the best so far is the newest version with the lowest value, worst component first', () => {
	const history = (version, a, b) => ({
		...emptyHistory(version),
		components: {
			a: { values: { 'weight.gzip': a } },
			b: b == null ? { absent: 'gone' } : { values: { 'weight.gzip': b } }
		}
	});
	const histories = [
		history('1.1.0', 900, 500),
		history('1.0.0', 900, 400),
		history('1.2.0', 990, 400)
	];
	const rows = bestSoFar(histories, metrics, 'weight.gzip');
	assert.deepEqual(
		rows.map((r) => [r.component, r.best, r.bestVersion, r.above]),
		[
			['a', 900, '1.1.0', false],
			['b', 400, '1.2.0', false]
		]
	);
	// A component that the latest version does not have has no distance.
	const removed = bestSoFar([...histories, history('1.3.0', 990, null)], metrics, 'weight.gzip');
	assert.deepEqual(
		removed.map((r) => r.component),
		['a']
	);
});

test('budgets come from the measured values and go up only when asked', () => {
	const components = {
		a: { values: { 'weight.gzip': 1000 } },
		b: { values: { 'weight.gzip': 2000 } },
		c: { values: { 'weight.gzip': 3000 } },
		d: { absent: 'not exported' }
	};
	const budgets = { b: 5000, c: 2500, d: 100, e: 200 };
	const kept = proposeBudgets({ components, metrics, budgets, slack: parseSlack('2%') });
	assert.deepEqual(kept.budgets, { a: 1020, b: 2040, c: 2500, d: 100, e: 200 });
	assert.deepEqual(
		kept.changes.map((c) => [c.component, c.status, c.over]),
		[
			['a', 'new', false],
			['b', 'lowered', false],
			['c', 'kept', true]
		]
	);
	const raised = proposeBudgets({ components, metrics, budgets, slack: 0.02, raise: true });
	assert.equal(raised.budgets.c, 3060);
	assert.deepEqual(
		parseBudgets(JSON.parse(serializeBudgets(raised.budgets, './s.json'))),
		raised.budgets
	);
	assert.throws(() => parseSlack('2'), /percent/);
});

const on = (vite, version, gzip) =>
	release(version, { 'weight.gzip': gzip }, { toolchain: { vite, svelte: '5.64.0', node: '25' } });

test('only a new major of the bundler or the compiler starts a line', () => {
	assert.equal(toolchainLine({ vite: '7.3.8', svelte: '5.64.0', node: '25' }), 'vite 7, svelte 5');
	assert.equal(toolchainLine({ vite: '7.9.0', svelte: '5.70.1', node: '22' }), 'vite 7, svelte 5');
	assert.equal(toolchainLine(null), null);
});

const moved = [
	on('7.3.8', '1.0.0', 10000),
	on('7.3.8', '1.1.0', 10100),
	on('8.4.6', '1.2.0', 12000),
	on('8.4.6', '1.3.0', 12600)
];

test('the report compares nothing across a break of the toolchain', () => {
	// 10100 to 12000 is the bundler; 12000 to 12600 is the library.
	const found = regressions(moved, metrics);
	assert.deepEqual(
		found.map((r) => [r.version, r.against]),
		[['1.3.0', '1.2.0']]
	);
	const [best] = bestSoFar(moved, metrics, 'weight.gzip');
	assert.deepEqual([best.best, best.bestVersion], [12000, '1.2.0']);
	const text = reportMarkdown({ title: 'R', histories: moved, metrics });
	assert.match(text, /Toolchain break at 1\.2\.0\*\* \(vite 7, svelte 5 to vite 8, svelte 5\)/);
	assert.match(
		reportHtml({ title: 'R', histories: moved, metrics }),
		/"breaks":\[false,false,true,false\]/
	);
});

test('a history of another line replaces the old values or is refused', () => {
	const old = release(
		'1.0.0',
		{ 'weight.gzip': 1, 'dom.elements': 2 },
		{ toolchain: { vite: '7.3.8' } }
	);
	const next = { vite: '8.4.6' };
	const part = { toolchain: next, components: { button: { values: { 'weight.gzip': 3 } } } };
	assert.throws(() => mergeHistory(old, part), /vite 7.*vite 8/);
	const all = mergeHistory(old, {
		toolchain: next,
		components: { button: { values: { 'weight.gzip': 3 }, errors: { dom: 'no browser' } } }
	});
	assert.deepEqual(all.components.button, {
		values: { 'weight.gzip': 3 },
		errors: { dom: 'no browser' }
	});
	// Another patch release of the same bundler adds to what is there.
	const added = mergeHistory(old, { ...part, toolchain: { vite: '7.4.0' } });
	assert.equal(added.components.button.values['dom.elements'], 2);
});

test('budgets of another toolchain fail the run until all are set again', () => {
	const cells = [{ component: 'button', metric: 'weight.gzip', status: 'pass', head: 900 }];
	const run = (budgetLine) =>
		assess({
			cells,
			metrics,
			budgets: { button: 5000 },
			budgetLine,
			toolchain: { vite: '8.4.6', svelte: '5.64.0' },
			version: '1.1.0'
		});
	assert.equal(run('vite 8, svelte 5').status, 'pass');
	assert.equal(run(null).status, 'pass');
	const stale = run('vite 7, svelte 5');
	assert.equal(stale.status, 'fail');
	assert.equal(stale.failures[0].status, 'stale-budgets');
	assert.match(verdictMarkdown(stale, metrics), /of vite 7, svelte 5, and this run uses vite 8/);

	const input = {
		components: { button: { values: { 'weight.gzip': 1000 } } },
		metrics,
		budgets: { button: 900 },
		budgetLine: 'vite 7, svelte 5',
		line: 'vite 8, svelte 5'
	};
	assert.throws(() => proposeBudgets(input), /--raise/);
	assert.equal(proposeBudgets({ ...input, raise: true }).budgets.button, 1020);
	assert.throws(
		() => proposeBudgets({ ...input, raise: true, budgets: { button: 900, dialog: 900 } }),
		/Not measured: dialog/
	);
	assert.equal(
		serializeBudgets({ button: 1 }, null, 'vite 8'),
		'{\n\t"$toolchain": "vite 8",\n\t"button": 1\n}\n'
	);
	assert.deepEqual(parseBudgets({ $toolchain: 'vite 8', button: 1 }), { button: 1 });
});
