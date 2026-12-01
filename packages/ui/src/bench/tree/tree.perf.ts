import { flushSync, hydrate, mount, unmount } from 'svelte';
import { describe, it } from 'vitest';
import { commands } from 'vitest/browser';
import type { TreeContext } from '../../lib/tree/index.js';
import TreeBench from './tree-bench.svelte';

// Run with `pnpm --filter @human-kit/ui exec vitest run --config vitest.bench.config.ts`.
// Every number is the median of REPEAT runs on this machine; compare runs, not machines.

const FIXTURE = 'src/bench/tree/tree-bench.svelte';
const REPEAT = 5;
// Each case writes its numbers here, relative to packages/ui (ignored by git).
const OUT = './results';

const ALL = Array.from(
	{ length: 600 },
	(_, index) => `cycle-${String(index + 1).padStart(3, '0')}`
);
// Fifty branches spread over the list, so a window always has open and closed ones.
const FIFTY = ALL.filter((_, index) => index % 12 === 0);

const CASES = [
	{ name: 'collapsed', keys: [] as string[] },
	{ name: '50 open', keys: FIFTY },
	{ name: 'all open', keys: ALL }
];

type Counters = { __treeBenchLive?: number; __treeBenchCreated?: number };
const counters = globalThis as Counters;

function median(values: number[]) {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.floor(sorted.length / 2)];
}

function percentile(values: number[], p: number) {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

// The tree batches structure through microtasks: drain them, flushing Svelte each time.
async function settle() {
	for (let round = 0; round < 30; round += 1) {
		await Promise.resolve();
		flushSync();
	}
}

function nextFrame() {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function countComments(root: Node) {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
	let count = 0;
	while (walker.nextNode()) count += 1;
	return count;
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

type Props = { virtual: boolean; defaultExpandedKeys: string[]; count?: boolean };

async function measureSsr(props: Props) {
	const html = await commands.renderOnServer(FIXTURE, props);
	const comments = html.match(/<!--[\s\S]*?-->/g) ?? [];
	return {
		ssrKB: Math.round(new Blob([html]).size / 102.4) / 10,
		ssrCommentKB: Math.round(new Blob([comments.join('')]).size / 102.4) / 10,
		ssrComments: comments.length,
		ssrRows: (html.match(/role="treeitem"/g) ?? []).length,
		html
	};
}

async function measureHydration(props: Props, html: string) {
	const target = newTarget();
	target.innerHTML = html;
	await nextFrame();
	const before = rowTops(target);
	const messages: string[] = [];
	const warn = console.warn;
	const error = console.error;
	console.warn = (...args: unknown[]) => messages.push(args.map(String).join(' '));
	console.error = (...args: unknown[]) => messages.push(args.map(String).join(' '));
	const start = performance.now();
	const app = hydrate(TreeBench, { target, props });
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
		hydrationWarnings: messages.filter((message) => /hydrat/i.test(message)).length,
		domElements: target.querySelectorAll('*').length,
		domComments: countComments(target)
	};
	unmount(app);
	target.remove();
	return result;
}

async function measureMount(props: Props) {
	const target = newTarget();
	let context: TreeContext | undefined;
	const start = performance.now();
	const app = mount(TreeBench, {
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

async function runCase(virtual: boolean, name: string, keys: string[]) {
	const props: Props = { virtual, defaultExpandedKeys: keys };
	const ssr = await measureSsr(props);

	const hydrations = [];
	for (let run = 0; run < REPEAT; run += 1)
		hydrations.push(await measureHydration(props, ssr.html));

	const mounts: number[] = [];
	const toggles: number[] = [];
	const expandAll: number[] = [];
	const scrollSteps: number[] = [];
	for (let run = 0; run < REPEAT; run += 1) {
		const { target, app, context, ms } = await measureMount(props);
		mounts.push(ms);
		await nextFrame();
		// Toggle one branch near the top: open it if it is closed, else close it.
		const id = keys.length === ALL.length ? 'cycle-002' : 'cycle-002';
		toggles.push(await timed(() => context.toggleNodeExpansion(id)));
		await timed(() => context.toggleNodeExpansion(id));
		await nextFrame();
		// Open every branch (or close them all, when they all are open).
		expandAll.push(
			await timed(() => context.setExpandedKeys(keys.length === ALL.length ? [] : ALL))
		);
		await timed(() => context.setExpandedKeys(keys));
		if (virtual) {
			await nextFrame();
			const scroller = target.querySelector<HTMLElement>('[role="tree"]');
			if (scroller) {
				for (let step = 0; step < 120; step += 1) {
					const start = performance.now();
					scroller.scrollTop += 72;
					scroller.dispatchEvent(new Event('scroll'));
					flushSync();
					scrollSteps.push(performance.now() - start);
				}
			}
		}
		unmount(app);
		target.remove();
	}

	counters.__treeBenchLive = 0;
	counters.__treeBenchCreated = 0;
	const counted = await measureMount({ ...props, count: true });
	const contentMounts = counters.__treeBenchLive ?? 0;
	const rows = counted.target.querySelectorAll('[role="treeitem"]').length;
	const domElements = counted.target.querySelectorAll('*').length;
	const domComments = countComments(counted.target);
	unmount(counted.app);
	counted.target.remove();

	const round = (value: number) => Math.round(value * 10) / 10;
	return {
		tree: virtual ? 'virtual' : 'plain',
		case: name,
		ssrKB: ssr.ssrKB,
		ssrCommentKB: ssr.ssrCommentKB,
		ssrRows: ssr.ssrRows,
		hydrateMs: round(median(hydrations.map((entry) => entry.hydrateMs))),
		hydrationJumpPx: Math.max(...hydrations.map((entry) => entry.jumpPx)),
		hydrationWarnings: Math.max(...hydrations.map((entry) => entry.hydrationWarnings)),
		hydratedDomElements: hydrations[0].domElements,
		hydratedDomComments: hydrations[0].domComments,
		mountMs: round(median(mounts)),
		rows,
		contentMounts,
		domElements,
		domComments,
		toggleOneMs: round(median(toggles)),
		expandAllMs: round(median(expandAll)),
		scrollStepMedianMs: virtual ? round(median(scrollSteps)) : null,
		scrollStepP95Ms: virtual ? round(percentile(scrollSteps, 0.95)) : null,
		scrollStepMaxMs: virtual ? round(Math.max(...scrollSteps)) : null
	};
}

describe('Tree performance', () => {
	for (const virtual of [false, true]) {
		for (const { name, keys } of CASES) {
			it(`${virtual ? 'virtual' : 'plain'} / ${name}`, { timeout: 600_000 }, async () => {
				const result = await runCase(virtual, name, keys);
				const file = `${OUT}/${result.tree}-${result.case.replace(/\s+/g, '-')}.json`;
				await commands.writeFile(file, JSON.stringify(result, null, '	'));
			});
		}
	}
});
