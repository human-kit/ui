import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';
import type { TreeContext } from '../index.js';
import TreeLazyTest from './tree-lazy-test.svelte';
import { stubIdle } from '../../test-utils/stub-idle.js';

const FIXTURE = 'src/lib/tree/root/tree-lazy-test.svelte';

type Registry = { __treeContentMounts?: Map<string, number> };
const registry = globalThis as Registry;

function mounts(id: string) {
	return registry.__treeContentMounts?.get(id) ?? 0;
}

function row(id: string) {
	return document.querySelector<HTMLElement>(`[role="treeitem"][id$="tree-item-${id}"]`);
}

function rowIds() {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="treeitem"]')).map((element) =>
		element.id.replace(/^.*tree-item-/, '')
	);
}

type LazyProps = {
	selectionPropagation?: 'none' | 'descendants';
	defaultExpandedKeys?: string[];
	selectedKeys?: Set<string | number>;
	hiddenIds?: string[];
};

async function renderTree(props: LazyProps = {}) {
	let context: TreeContext | undefined;
	const screen = await render(TreeLazyTest, {
		...props,
		onContext: (value: TreeContext) => {
			context = value;
		}
	});
	return { screen, context: () => context as TreeContext };
}

beforeEach(() => {
	registry.__treeContentMounts = new Map();
});

describe('Tree: closed branches', () => {
	it('mounts nothing under a closed branch, and mounts it when the branch opens', async () => {
		const { context } = await renderTree();

		expect(rowIds()).toEqual(['labs', 'scans', 'consent']);
		expect(mounts('blood')).toBe(0);
		expect(mounts('march')).toBe(0);
		expect(mounts('ultrasound')).toBe(0);

		context().expandNode('labs');
		await expect.poll(() => rowIds()).toEqual(['labs', 'blood', 'hormones', 'scans', 'consent']);
		expect(mounts('blood')).toBe(1);
		expect(mounts('march')).toBe(0);

		context().collapseNode('labs');
		await expect.poll(() => rowIds()).toEqual(['labs', 'scans', 'consent']);
		expect(mounts('blood')).toBe(0);
	});

	it('marks a closed branch as one from the first render, with its trigger', async () => {
		await renderTree();
		flushSync();

		expect(row('labs')?.getAttribute('aria-expanded')).toBe('false');
		expect(row('scans')?.getAttribute('aria-expanded')).toBe('false');
		expect(row('consent')?.hasAttribute('aria-expanded')).toBe(false);
		expect(document.querySelector('[data-testid="trigger-labs"]')).not.toBeNull();
		expect(document.querySelector('[data-testid="trigger-consent"]')).toBeNull();
	});

	it("mounts each node's content once on a client render", async () => {
		await renderTree({ defaultExpandedKeys: ['labs', 'blood'] });

		await expect
			.poll(() => rowIds())
			.toEqual(['labs', 'blood', 'march', 'april', 'hormones', 'scans', 'consent']);
		await tick();
		// Open branches run their markup once more in the hidden pass, to mount their children;
		// every other node's content mounts on its row only.
		for (const id of ['march', 'april', 'hormones', 'scans', 'consent']) {
			expect(mounts(id)).toBe(1);
		}
		for (const id of ['labs', 'blood']) {
			expect(mounts(id)).toBe(2);
		}
	});

	it('opens every branch at once', async () => {
		const { context } = await renderTree();

		context().setExpandedKeys(['labs', 'blood', 'scans']);
		await expect
			.poll(() => rowIds())
			.toEqual(['labs', 'blood', 'march', 'april', 'hormones', 'scans', 'ultrasound', 'consent']);
		expect(row('march')?.getAttribute('aria-level')).toBe('3');
		expect(row('april')?.getAttribute('aria-posinset')).toBe('2');
		expect(row('april')?.getAttribute('aria-setsize')).toBe('2');
	});

	it('keeps the keys of nodes under a branch that closes, and shows them when it opens', async () => {
		const { context } = await renderTree({ defaultExpandedKeys: ['labs', 'blood'] });
		await expect.poll(() => row('march')).not.toBeNull();

		context().setItemSelection('march', true);
		context().collapseNode('labs');
		await expect.poll(() => row('blood')).toBeNull();

		expect(context().getSelectedKeys()).toEqual(new Set(['march']));
		expect(context().getExpandedKeys()).toEqual(new Set(['blood']));

		context().expandNode('labs');
		await expect.poll(() => row('march')).not.toBeNull();
		expect(row('march')?.getAttribute('aria-selected')).toBe('true');
	});

	it('drops the keys of a node removed while its branch was closed, once the branch opens', async () => {
		const { screen, context } = await renderTree({ defaultExpandedKeys: ['labs'] });
		await expect.poll(() => row('hormones')).not.toBeNull();
		context().setItemSelection('hormones', true);
		context().collapseNode('labs');
		await expect.poll(() => row('hormones')).toBeNull();

		// Every prop goes again: a rerender resets the ones it leaves out.
		await screen.rerender({
			defaultExpandedKeys: ['labs'],
			selectedKeys: context().getSelectedKeys(),
			hiddenIds: ['hormones']
		});
		expect(context().getSelectedKeys()).toEqual(new Set(['hormones']));

		context().expandNode('labs');
		await expect.poll(() => context().getSelectedKeys()).toEqual(new Set());
		expect(rowIds()).toEqual(['labs', 'blood', 'scans', 'consent']);
	});
});

describe('Tree: descendant propagation over closed branches', () => {
	it('selects every descendant of a closed branch, mounted or not', async () => {
		const { context } = await renderTree({ selectionPropagation: 'descendants' });

		context().setItemSelection('labs', true);
		await expect
			.poll(() => context().getSelectedKeys())
			.toEqual(new Set(['labs', 'blood', 'hormones', 'march', 'april']));
		expect(row('labs')?.getAttribute('aria-checked')).toBe('true');
	});

	it('shows a closed branch as partly selected when a hidden descendant is', async () => {
		// The tree learns it while the browser is idle, and a busy machine can have no idle time.
		const idle = stubIdle();
		try {
			await renderTree({ selectionPropagation: 'descendants', selectedKeys: new Set(['april']) });
			flushSync();
			expect(row('labs')?.getAttribute('aria-checked')).toBe('false');

			idle.runAll();
			await expect.poll(() => row('labs')?.getAttribute('aria-checked')).toBe('mixed');
		} finally {
			// The unmount cancels the background step, thus it needs the stub.
			await cleanup();
			idle.restore();
		}
	});
});

describe('Tree: server render and hydration', () => {
	let target: HTMLElement | null = null;
	let app: ReturnType<typeof hydrate> | null = null;

	afterEach(() => {
		if (app) unmount(app);
		target?.remove();
		app = null;
		target = null;
	});

	it('hydrates open and closed branches without a mismatch or a change', async () => {
		const props = { defaultExpandedKeys: ['labs'] };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);

		const served = target.innerHTML.match(/role="treeitem"[^>]*/g)?.length;
		expect(served).toBe(5);
		expect(target.querySelector('[data-testid="trigger-scans"]')).not.toBeNull();
		expect(target.querySelector('[data-testid="trigger-blood"]')).not.toBeNull();
		expect(row('blood')?.getAttribute('aria-expanded')).toBe('false');
		expect(row('blood')?.getAttribute('aria-setsize')).toBe('2');
		const servedRows = rowIds();

		const messages: string[] = [];
		const warn = console.warn;
		console.warn = (...args: unknown[]) => messages.push(args.map(String).join(' '));
		try {
			app = hydrate(TreeLazyTest, { target, props });
			flushSync();
			await tick();
		} finally {
			console.warn = warn;
		}

		expect(messages.filter((message) => /hydrat/i.test(message))).toEqual([]);
		expect(rowIds()).toEqual(servedRows);
		expect(row('blood')?.getAttribute('aria-expanded')).toBe('false');
		expect(mounts('march')).toBe(0);
	});
});
