import { flushSync, hydrate, mount, unmount } from 'svelte';
import { describe, it } from 'vitest';
import { commands } from 'vitest/browser';
import type { TreeContext } from '../../lib/tree/index.js';
import TreeDescendantsBench from './tree-descendants-bench.svelte';

// The Tree with `selectionPropagation="descendants"`. Run with
// `TREE_BENCH_FILE=src/bench/tree/tree-descendants.perf.ts pnpm --filter @human-kit/ui exec vitest run --config vitest.bench.config.ts`.
// Every number is the median of REPEAT runs on this machine. 1.9.1 has no
// `partiallySelectedKeys` and spreads it on the root as an attribute: a few bytes of markup.

const FIXTURE = 'src/bench/tree/tree-descendants-bench.svelte';
const REPEAT = 5;
const OUT = './results';

const YEARS = Array.from({ length: 6 }, (_, index) => `year-${String(index + 1).padStart(3, '0')}`);
const CYCLES = Array.from(
	{ length: 600 },
	(_, index) => `cycle-${String(index + 1).padStart(3, '0')}`
);
// Fifty cycles spread over the first five years; the sixth stays closed.
const FIFTY = CYCLES.slice(0, 500).filter((_, index) => index % 10 === 0);
const BIG_BRANCH = 'year-006';
// A few nodes deep inside closed branches, and the branches that hold them.
const SELECTED = ['embryo-001-1', 'embryo-250-3', 'embryo-599-8'];
const HINT = ['year-001', 'cycle-001', 'year-003', 'cycle-250', 'year-006', 'cycle-599'];

const CASES = [
	{ name: 'collapsed', keys: [] as string[], toggle: 'year-002' },
	{ name: '50 open', keys: [...YEARS.slice(0, 5), ...FIFTY], toggle: 'cycle-002' },
	{ name: 'all open', keys: [...YEARS, ...CYCLES], toggle: 'cycle-002' }
];

type Counters = { __treeBenchLive?: number; __treeBenchCreated?: number };
const counters = globalThis as Counters;
// 1.9.1 has no background registration.
type LazyContext = Omit<TreeContext, 'isBackgroundRegistrationPending'> & {
	isBackgroundRegistrationPending?: () => boolean;
};

function median(values: number[]) {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.floor(sorted.length / 2)];
}

async function settle() {
	for (let round = 0; round < 30; round += 1) {
		await Promise.resolve();
		flushSync();
	}
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function rowTops(root: HTMLElement) {
	return Array.from(root.querySelectorAll<HTMLElement>('[role="treeitem"]'))
		.slice(0, 20)
		.map((row) => Math.round(row.getBoundingClientRect().top * 10) / 10);
}

function newTarget() {
	const target = document.createElement('div');
	document.body.append(target);
	return target;
}

type Props = {
	virtual: boolean;
	defaultExpandedKeys: string[];
	selectedKeys: string[];
	hint?: string[];
	count?: boolean;
};

async function measureHydration(props: Props, html: string) {
	const target = newTarget();
	target.innerHTML = html;
	await nextFrame();
	const before = rowTops(target);
	const mixedBefore = target.querySelectorAll('[aria-checked="mixed"]').length;
	const messages: string[] = [];
	const warn = console.warn;
	const error = console.error;
	console.warn = (...args: unknown[]) => messages.push(args.map(String).join(' '));
	console.error = (...args: unknown[]) => messages.push(args.map(String).join(' '));
	const start = performance.now();
	const app = hydrate(TreeDescendantsBench, { target, props });
	flushSync();
	await settle();
	const ms = performance.now() - start;
	console.warn = warn;
	console.error = error;
	await nextFrame();
	const after = rowTops(target);
	const jump = Math.max(0, ...after.map((top, index) => Math.abs(top - (before[index] ?? top))));
	const result = {
		hydrateMs: ms,
		jumpPx: jump,
		mixedBefore,
		hydrationWarnings: messages.filter((message) => /hydrat/i.test(message)).length
	};
	unmount(app);
	target.remove();
	return result;
}

async function measureMount(props: Props) {
	const target = newTarget();
	let context: TreeContext | undefined;
	const start = performance.now();
	const app = mount(TreeDescendantsBench, {
		target,
		props: {
			...props,
			get context() {
				return context;
			},
			set context(value) {
				context = value;
			}
		}
	});
	flushSync();
	await settle();
	const ms = performance.now() - start;
	return { target, app, context: context as TreeContext, ms };
}

async function timed(action: () => void) {
	const start = performance.now();
	action();
	flushSync();
	await settle();
	return performance.now() - start;
}

// Wall time from the end of the mount until the background registration is done.
async function waitForBackground(tree: TreeContext) {
	const context = tree as LazyContext;
	const start = performance.now();
	while (context.isBackgroundRegistrationPending?.()) {
		await new Promise((resolve) => setTimeout(resolve, 4));
		if (performance.now() - start > 60_000) throw new Error('Background registration stalled');
	}
	return context.isBackgroundRegistrationPending ? performance.now() - start : 0;
}

async function runCase(virtual: boolean, name: string, keys: string[], toggle: string) {
	const props: Props = {
		virtual,
		defaultExpandedKeys: keys,
		selectedKeys: SELECTED,
		hint: HINT
	};
	const html = await commands.renderOnServer(FIXTURE, props);

	const hydrations = [];
	for (let run = 0; run < REPEAT; run += 1) hydrations.push(await measureHydration(props, html));

	const mounts: number[] = [];
	const checks: number[] = [];
	const unchecks: number[] = [];
	const backgrounds: number[] = [];
	const toggles: number[] = [];
	let emitted = 0;
	for (let run = 0; run < REPEAT; run += 1) {
		// Check the big branch at once, before the background registration can reach it.
		const first = await measureMount(props);
		mounts.push(first.ms);
		checks.push(await timed(() => first.context.setItemSelection(BIG_BRANCH, true)));
		emitted = first.context.getSelectedKeys().size;
		unchecks.push(await timed(() => first.context.setItemSelection(BIG_BRANCH, false)));
		unmount(first.app);
		first.target.remove();

		const second = await measureMount(props);
		backgrounds.push(await waitForBackground(second.context));
		await nextFrame();
		toggles.push(await timed(() => second.context.toggleNodeExpansion(toggle)));
		unmount(second.app);
		second.target.remove();
	}

	counters.__treeBenchLive = 0;
	const counted = await measureMount({ ...props, count: true });
	const contentMounts = counters.__treeBenchLive ?? 0;
	const rows = counted.target.querySelectorAll('[role="treeitem"]').length;
	const mixedAfterMount = counted.target.querySelectorAll('[aria-checked="mixed"]').length;
	await waitForBackground(counted.context);
	await nextFrame();
	const contentMountsAfterBackground = counters.__treeBenchLive ?? 0;
	const mixedAfterBackground = counted.target.querySelectorAll('[aria-checked="mixed"]').length;
	unmount(counted.app);
	counted.target.remove();

	const round = (value: number) => Math.round(value * 10) / 10;
	return {
		tree: virtual ? 'virtual' : 'plain',
		case: name,
		ssrKB: Math.round(new Blob([html]).size / 102.4) / 10,
		ssrRows: (html.match(/role="treeitem"/g) ?? []).length,
		ssrMixed: (html.match(/aria-checked="mixed"/g) ?? []).length,
		hydrateMs: round(median(hydrations.map((entry) => entry.hydrateMs))),
		hydrationJumpPx: Math.max(...hydrations.map((entry) => entry.jumpPx)),
		hydrationWarnings: Math.max(...hydrations.map((entry) => entry.hydrationWarnings)),
		mountMs: round(median(mounts)),
		rows,
		contentMounts,
		contentMountsAfterBackground,
		mixedAfterMount,
		mixedAfterBackground,
		toggleOneMs: round(median(toggles)),
		checkBigBranchMs: round(median(checks)),
		uncheckBigBranchMs: round(median(unchecks)),
		checkBigBranchEmitted: emitted,
		backgroundMs: round(median(backgrounds))
	};
}

describe('Tree performance, descendant propagation', () => {
	for (const virtual of [false, true]) {
		for (const { name, keys, toggle } of CASES) {
			it(`${virtual ? 'virtual' : 'plain'} / ${name}`, { timeout: 900_000 }, async () => {
				const result = await runCase(virtual, name, keys, toggle);
				const file = `${OUT}/descendants-${result.tree}-${result.case.replace(/\s+/g, '-')}.json`;
				await commands.writeFile(file, JSON.stringify(result, null, '	'));
			});
		}
	}
});
