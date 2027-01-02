// The pure parts that are specific to this repository. The generic core has its own tests.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { metrics } from './metrics.mjs';
import { buildCells, confirm, notable, suspects } from './lib/compare.mjs';
import { coverageProblems } from './lib/coverage.mjs';
import { exportsOf } from './lib/exports.mjs';
import { releaseCheck } from './lib/release.mjs';
import { libraryImports, membersOf } from './lib/stub-plugin.mjs';

const entry = (values = {}, extra = {}) => ({ values, samples: {}, errors: {}, ...extra });

test('a demo is read for its library imports and the parts it uses', () => {
	const source = `
		import { Accordion } from '@human-kit/ui/accordion';
		import { scaleTime as time } from '@human-kit/ui/chart/scales/time';
		import { files } from './data.js';
		<Accordion.Root><Accordion.Item /></Accordion.Root>`;
	assert.deepEqual(libraryImports(source), [
		{ spec: '@human-kit/ui/accordion', imported: 'Accordion', local: 'Accordion' },
		{ spec: '@human-kit/ui/chart/scales/time', imported: 'scaleTime', local: 'time' }
	]);
	assert.deepEqual(membersOf(source, 'Accordion'), ['Item', 'Root']);
	assert.throws(() => libraryImports(`import * as ui from '@human-kit/ui';`), /by name only/);
});

test('the exports of a namespace are read without running the code', () => {
	const dir = mkdtempSync(join(tmpdir(), 'hk-bench-'));
	try {
		mkdirSync(join(dir, 'root'));
		writeFileSync(join(dir, 'root', 'root.svelte'), '<div></div>');
		writeFileSync(join(dir, 'parts.js'), `export { default as Root } from './root/root.svelte';`);
		writeFileSync(join(dir, 'scale.js'), 'export function scale() {}\nexport const ticks = 1;');
		writeFileSync(
			join(dir, 'index.js'),
			[
				`export * as Thing from './parts.js';`,
				`import * as Parts from './parts.js';`,
				`export { Parts };`,
				`export * from './scale.js';`,
				`export default Parts;`
			].join('\n')
		);
		const names = exportsOf(join(dir, 'index.js'));
		assert.deepEqual([...names.keys()].sort(), ['Parts', 'Thing', 'default', 'scale', 'ticks']);
		assert.equal(names.get('scale'), null);
		assert.deepEqual([...exportsOf(names.get('Thing')).keys()], ['Root']);
		assert.equal(names.get('Parts'), names.get('Thing'));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test('every export needs a demo or a waiver with a reason', () => {
	const input = {
		exports: ['./button', './portal', './package.json'],
		chartParts: ['Line'],
		components: { button: { covers: ['./button'] } },
		demos: { button: `import { Button } from '@human-kit/ui/button';\n<Chart.Line />` },
		waivers: { './portal': 'Infrastructure.' }
	};
	assert.deepEqual(coverageProblems(input), []);

	const missing = coverageProblems({
		...input,
		exports: [...input.exports, './meter'],
		chartParts: ['Line', 'Bar']
	});
	assert.equal(missing.length, 2);
	assert.match(missing[0], /"\.\/meter" has no benchmark/);
	assert.match(missing[1], /"chart\.Bar" has no benchmark/);

	const wrong = coverageProblems({
		...input,
		demos: { button: '<Chart.Line />', extra: '' },
		waivers: { './portal': ' ', './gone': 'Old.' }
	}).join('\n');
	assert.match(wrong, /does not import @human-kit\/ui\/button/);
	assert.match(wrong, /extra.svelte has no entry/);
	assert.match(wrong, /"\.\/portal" needs a reason/);
	assert.match(wrong, /"\.\/gone" matches nothing/);
});

test('cells: absent, new, broken and measured components', () => {
	const groups = ['weight'];
	const cells = buildCells(
		['same', 'heavier', 'added', 'removed', 'broken', 'never'],
		groups,
		{
			same: entry({ 'weight.gzip': 1000 }),
			heavier: entry({ 'weight.gzip': 1000 }),
			added: { absent: 'no export' },
			removed: entry({ 'weight.gzip': 1000 }),
			broken: entry({ 'weight.gzip': 1000 }),
			never: { absent: 'no export' }
		},
		{
			same: entry({ 'weight.gzip': 1000 }),
			heavier: entry({ 'weight.gzip': 1500 }),
			added: entry({ 'weight.gzip': 500 }),
			removed: { absent: 'no export' },
			broken: entry({}, { errors: { weight: 'build: boom' } }),
			never: { absent: 'no export' }
		}
	);
	assert.deepEqual(
		cells.map((cell) => [cell.component, cell.status]),
		[
			['same', 'pass'],
			['heavier', 'fail'],
			['added', 'new'],
			['removed', 'missing'],
			['broken', 'broken']
		]
	);
	assert.deepEqual(
		notable(cells).map((cell) => cell.component),
		['heavier', 'removed', 'broken']
	);
});

test('a demo that the base cannot run is a visible warning, not a new component', () => {
	const cells = buildCells(
		['a'],
		['weight'],
		{ a: { absent: 'no Thing.Part' } },
		{ a: entry({ 'weight.gzip': 500 }) }
	);
	assert.deepEqual(
		cells.map((cell) => cell.status),
		['new', 'missing']
	);
	assert.match(notable(cells)[0].error, /no Thing\.Part/);
});

test('a slower timing fails only when a second measurement agrees', () => {
	const timing = (ms) =>
		entry({}, { samples: { 'cpu.mount': Array.from({ length: 7 }, (_, i) => ms + i / 10) } });
	const measure = (after) => buildCells(['a'], ['cpu'], { a: timing(20) }, { a: timing(after) });
	const first = measure(30);
	assert.deepEqual(
		[...suspects(first)].map(([group, set]) => [group, [...set]]),
		[['cpu', ['a']]]
	);
	assert.equal(confirm(first, measure(30))[0].status, 'fail');
	assert.equal(confirm(first, measure(20))[0].status, 'warn');
});

test('a leak also needs a second measurement', () => {
	const leak = (nodes) => entry({ 'leak.nodes': nodes });
	const measure = (after) => buildCells(['a'], ['leak'], { a: leak(0) }, { a: leak(after) });
	const first = measure(40);
	assert.deepEqual([...suspects(first).keys()], ['leak']);
	assert.equal(confirm(first, measure(40))[0].status, 'fail');
	assert.equal(confirm(first, measure(0))[0].status, 'warn');
});

const historyWith = (verdict, values = {}) => ({
	version: '2.0.0',
	components: { button: { values } },
	verdict
});
const check = (history, extra = {}) =>
	releaseCheck({
		history,
		version: '2.0.0',
		sourceTree: 'abc',
		metrics,
		budgets: {},
		accepted: [],
		...extra
	});

test('a release needs a complete comparison of the source that is published', () => {
	const good = { against: '1.9.0', complete: true, sourceTree: 'abc', cells: [] };
	assert.equal(check(historyWith(good)).ok, true);
	assert.equal(check(null).ok, false);
	assert.equal(check(historyWith(null)).ok, false);
	assert.equal(check(historyWith({ ...good, fromHistory: true })).ok, false);
	assert.match(check(historyWith({ ...good, complete: false })).reasons[0], /not complete/);
	assert.match(check(historyWith({ ...good, sourceTree: 'def' })).reasons[0], /changed after/);
});

test('a release stops on a regression until the owner accepts it, and on a budget', () => {
	const cell = {
		component: 'button',
		metric: 'weight.gzip',
		status: 'fail',
		base: 1000,
		head: 1500
	};
	const history = historyWith(
		{ against: '1.9.0', complete: true, sourceTree: 'abc', cells: [cell] },
		{ 'weight.gzip': 1500 }
	);
	assert.equal(check(history).ok, false);
	const accepted = [
		{
			component: 'button',
			metric: 'weight.gzip',
			version: '2.0.0',
			upTo: 500,
			reason: 'A new feature.',
			approvedBy: 'owner'
		}
	];
	assert.equal(check(history, { accepted }).ok, true);
	assert.equal(check(history, { accepted, budgets: { button: 1400 } }).ok, false);

	// One entry for the weight covers the three metrics of one loss.
	const three = ['weight.gzip', 'weight.brotli', 'weight.own'].map((metric) => ({
		...cell,
		metric
	}));
	const all = historyWith(
		{ against: '1.9.0', complete: true, sourceTree: 'abc', cells: three },
		{ 'weight.gzip': 1500 }
	);
	assert.equal(check(all, { accepted }).ok, false);
	assert.equal(check(all, { accepted: [{ ...accepted[0], metric: 'weight' }] }).ok, true);
});
