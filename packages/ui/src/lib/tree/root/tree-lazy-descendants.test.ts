import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';
import type { TreeContext } from '../index.js';
import TreeLazyTest from './tree-lazy-test.svelte';

const FIXTURE = 'src/lib/tree/root/tree-lazy-test.svelte';
const LABS_SUBTREE = ['labs', 'blood', 'hormones', 'march', 'april'];

type Registry = { __treeContentMounts?: Map<string, number> };
const registry = globalThis as Registry;

function mounts(id: string) {
	return registry.__treeContentMounts?.get(id) ?? 0;
}

function row(id: string) {
	return document.querySelector<HTMLElement>(`[role="treeitem"][id$="tree-item-${id}"]`);
}

function checked(id: string) {
	return row(id)?.getAttribute('aria-checked');
}

function clickCheckbox(id: string) {
	const checkbox = document.querySelector<HTMLElement>(`[data-testid="checkbox-${id}"]`);
	if (!checkbox) throw new Error(`No checkbox for ${id}`);
	checkbox.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
	checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
}

// Holds the background registration until a test runs it, so a test can act before it.
function stubIdle() {
	const callbacks = new Map<number, IdleRequestCallback>();
	let next = 1;
	const request = globalThis.requestIdleCallback;
	const cancel = globalThis.cancelIdleCallback;
	const cancelSpy = vi.fn((handle: number) => callbacks.delete(handle));
	globalThis.requestIdleCallback = ((callback: IdleRequestCallback) => {
		const handle = next++;
		callbacks.set(handle, callback);
		return handle;
	}) as typeof requestIdleCallback;
	globalThis.cancelIdleCallback = cancelSpy as unknown as typeof cancelIdleCallback;
	return {
		cancelSpy,
		pending: () => callbacks.size,
		runAll() {
			while (callbacks.size > 0) {
				const [handle, callback] = callbacks.entries().next().value as [
					number,
					IdleRequestCallback
				];
				callbacks.delete(handle);
				callback({ didTimeout: false, timeRemaining: () => 50 });
			}
			flushSync();
		},
		restore() {
			globalThis.requestIdleCallback = request;
			globalThis.cancelIdleCallback = cancel;
		}
	};
}

type LazyProps = {
	defaultExpandedKeys?: string[];
	selectedKeys?: Set<string | number>;
	partiallySelectedKeys?: string[];
	disabledKeys?: string[];
	virtual?: boolean;
};

async function renderTree(props: LazyProps = {}) {
	let context: TreeContext | undefined;
	const emitted: string[][] = [];
	const screen = await render(TreeLazyTest, {
		selectionPropagation: 'descendants',
		...props,
		onSelectionChange: (keys: Set<string | number>) => emitted.push([...keys].map(String)),
		onContext: (value: TreeContext) => {
			context = value;
		}
	});
	return { screen, emitted, context: () => context as TreeContext };
}

let idle: ReturnType<typeof stubIdle>;

beforeEach(() => {
	registry.__treeContentMounts = new Map();
	idle = stubIdle();
});

afterEach(async () => {
	// The unmount cancels the background step, thus it needs the stub: WebKit has no
	// `cancelIdleCallback`.
	await cleanup();
	idle.restore();
});

for (const virtual of [false, true]) {
	describe(`Tree: lazy descendant propagation (${virtual ? 'virtualized' : 'plain'})`, () => {
		it('mounts nothing under closed branches until something needs it', async () => {
			await renderTree({ virtual });
			flushSync();

			expect(row('labs')?.getAttribute('aria-expanded')).toBe('false');
			for (const id of ['blood', 'hormones', 'march', 'april', 'ultrasound']) {
				expect(mounts(id)).toBe(0);
			}
		});

		it('checking a closed branch emits every descendant key, and mounts only that branch', async () => {
			const { emitted, context } = await renderTree({ virtual });
			flushSync();

			clickCheckbox('labs');

			await expect.poll(() => emitted.at(-1)).toEqual(LABS_SUBTREE);
			expect(emitted).toHaveLength(1);
			expect(checked('labs')).toBe('true');
			expect(mounts('march')).toBe(1);
			expect(mounts('ultrasound')).toBe(0);
			expect(context().getSelectedKeys()).toEqual(new Set(LABS_SUBTREE));

			// Opening the checked branch shows its children checked.
			context().setExpandedKeys(['labs', 'blood']);
			await expect.poll(() => checked('april')).toBe('true');
			expect(checked('blood')).toBe('true');
			expect(checked('hormones')).toBe('true');
		});

		it('unchecking a child under a selected branch emits the keys of its unopened siblings', async () => {
			const { emitted } = await renderTree({
				virtual,
				defaultExpandedKeys: ['labs'],
				selectedKeys: new Set(['labs'])
			});
			await expect.poll(() => checked('hormones')).toBe('true');
			expect(mounts('march')).toBe(0);

			clickCheckbox('hormones');

			await expect.poll(() => emitted.at(-1)).toEqual(['blood', 'march', 'april']);
			expect(checked('labs')).toBe('mixed');
			expect(checked('blood')).toBe('true');
		});

		it('unchecking a closed branch also drops the selected keys deep inside it', async () => {
			const { emitted } = await renderTree({ virtual, selectedKeys: new Set(['labs', 'march']) });
			await expect.poll(() => checked('labs')).toBe('true');
			expect(mounts('march')).toBe(0);

			clickCheckbox('labs');

			await expect.poll(() => emitted.at(-1)).toEqual([]);
			expect(checked('labs')).toBe('false');
		});

		it('checking another branch keeps the full subtree of a preselected closed one', async () => {
			const { emitted } = await renderTree({ virtual, selectedKeys: new Set(['labs']) });
			flushSync();

			clickCheckbox('scans');

			await expect
				.poll(() => emitted.at(-1))
				.toEqual(['labs', 'scans', 'blood', 'hormones', 'ultrasound', 'march', 'april']);
		});

		it('turns a closed branch mixed once the background registration reaches it', async () => {
			const { context } = await renderTree({ virtual, selectedKeys: new Set(['april']) });
			flushSync();
			expect(checked('labs')).toBe('false');
			expect(context().isBackgroundRegistrationPending()).toBe(true);

			idle.runAll();

			await expect.poll(() => checked('labs')).toBe('mixed');
			expect(checked('scans')).toBe('false');
			expect(context().isBackgroundRegistrationPending()).toBe(false);
			expect(mounts('april')).toBe(1);
			expect(mounts('ultrasound')).toBe(1);
		});

		it('renders a hinted branch mixed before its subtree registers', async () => {
			await renderTree({
				virtual,
				selectedKeys: new Set(['april']),
				partiallySelectedKeys: ['labs', 'blood']
			});
			flushSync();
			expect(checked('labs')).toBe('mixed');
			expect(mounts('april')).toBe(0);

			idle.runAll();
			await tick();
			expect(checked('labs')).toBe('mixed');
		});

		it('stops the background registration when the tree unmounts', async () => {
			const { screen } = await renderTree({ virtual });
			flushSync();
			expect(idle.pending()).toBe(1);

			screen.unmount();

			expect(idle.cancelSpy).toHaveBeenCalled();
			expect(idle.pending()).toBe(0);
		});
	});

	describe(`Tree: a branch follows its children (${virtual ? 'virtualized' : 'plain'})`, () => {
		const open = ['labs', 'blood'];

		function lastKeys(emitted: string[][]) {
			return [...(emitted.at(-1) ?? [])].sort();
		}

		it('checks a branch when every child is checked by hand, at each level', async () => {
			const { emitted } = await renderTree({ virtual, defaultExpandedKeys: open });
			await expect.poll(() => checked('march')).toBe('false');

			clickCheckbox('march');
			await expect.poll(() => checked('blood')).toBe('mixed');
			expect(checked('labs')).toBe('mixed');

			clickCheckbox('april');
			await expect.poll(() => checked('blood')).toBe('true');
			expect(checked('labs')).toBe('mixed');
			expect(lastKeys(emitted)).toEqual(['april', 'blood', 'march']);

			clickCheckbox('hormones');
			await expect.poll(() => checked('labs')).toBe('true');
			expect(lastKeys(emitted)).toEqual([...LABS_SUBTREE].sort());
		});

		it('turns a checked branch mixed when a child is unchecked, and checked when it is checked again', async () => {
			const { emitted } = await renderTree({
				virtual,
				defaultExpandedKeys: open,
				selectedKeys: new Set(['labs'])
			});
			await expect.poll(() => checked('april')).toBe('true');

			clickCheckbox('april');
			await expect.poll(() => checked('blood')).toBe('mixed');
			expect(checked('labs')).toBe('mixed');
			expect(lastKeys(emitted)).toEqual(['hormones', 'march']);

			clickCheckbox('april');
			await expect.poll(() => checked('labs')).toBe('true');
			expect(checked('blood')).toBe('true');
			expect(lastKeys(emitted)).toEqual([...LABS_SUBTREE].sort());
		});

		it('unchecks the subtree of a branch that is checked only through its children', async () => {
			const { emitted, context } = await renderTree({
				virtual,
				defaultExpandedKeys: open,
				selectedKeys: new Set(['march', 'april', 'hormones'])
			});
			await expect.poll(() => checked('labs')).toBe('true');
			expect(context().getSelectedKeys()).toEqual(new Set(LABS_SUBTREE));

			clickCheckbox('blood');
			await expect.poll(() => lastKeys(emitted)).toEqual(['hormones']);
			expect(checked('labs')).toBe('mixed');
			expect(checked('march')).toBe('false');

			clickCheckbox('blood');
			await expect.poll(() => checked('labs')).toBe('true');

			clickCheckbox('labs');
			await expect.poll(() => emitted.at(-1)).toEqual([]);
			expect(checked('blood')).toBe('false');
		});

		it('checks a closed branch that is not mounted when its last child is checked', async () => {
			const { emitted, context } = await renderTree({ virtual, selectedKeys: new Set(['blood']) });
			flushSync();
			expect(mounts('hormones')).toBe(0);

			context().setItemSelection('hormones', true);

			await expect.poll(() => lastKeys(emitted)).toEqual([...LABS_SUBTREE].sort());
			expect(checked('labs')).toBe('true');
		});

		it('checks a closed branch once the background registration finds all its children checked', async () => {
			const { context } = await renderTree({
				virtual,
				selectedKeys: new Set(['blood', 'hormones'])
			});
			flushSync();
			expect(checked('labs')).toBe('false');

			idle.runAll();

			await expect.poll(() => checked('labs')).toBe('true');
			expect(context().getSelectedKeys()).toEqual(new Set(LABS_SUBTREE));
		});

		it('ignores a disabled child, in the two directions', async () => {
			const { emitted } = await renderTree({
				virtual,
				defaultExpandedKeys: open,
				disabledKeys: ['hormones']
			});
			await expect.poll(() => checked('march')).toBe('false');

			clickCheckbox('march');
			clickCheckbox('april');
			await expect.poll(() => checked('labs')).toBe('true');
			expect(lastKeys(emitted)).toEqual(['april', 'blood', 'labs', 'march']);

			clickCheckbox('march');
			await expect.poll(() => checked('labs')).toBe('mixed');
			expect(checked('blood')).toBe('mixed');
			expect(lastKeys(emitted)).toEqual(['april']);
		});

		it('passes the state up through a disabled branch, which stays out of the keys', async () => {
			const { emitted } = await renderTree({
				virtual,
				defaultExpandedKeys: open,
				disabledKeys: ['blood']
			});
			await expect.poll(() => checked('march')).toBe('false');

			clickCheckbox('march');
			clickCheckbox('april');
			await expect.poll(() => lastKeys(emitted)).toEqual(['april', 'march']);
			expect(checked('labs')).toBe('mixed');

			clickCheckbox('hormones');
			await expect.poll(() => checked('labs')).toBe('true');
			expect(lastKeys(emitted)).toEqual(['april', 'hormones', 'labs', 'march']);

			clickCheckbox('april');
			await expect.poll(() => checked('labs')).toBe('mixed');
			expect(lastKeys(emitted)).toEqual(['hormones', 'march']);
		});
	});
}

describe('Tree: lazy descendant propagation, server render', () => {
	let target: HTMLElement | null = null;
	let app: ReturnType<typeof hydrate> | null = null;

	afterEach(() => {
		if (app) unmount(app);
		target?.remove();
		app = null;
		target = null;
	});

	async function serve(props: Record<string, unknown>) {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
	}

	it('paints a hinted branch mixed from the server, and hydrates without a change', async () => {
		const props = {
			selectionPropagation: 'descendants' as const,
			selectedKeys: ['april'],
			partiallySelectedKeys: ['labs']
		};
		await serve(props);
		expect(checked('labs')).toBe('mixed');
		expect(checked('scans')).toBe('false');

		const messages: string[] = [];
		const warn = console.warn;
		console.warn = (...args: unknown[]) => messages.push(args.map(String).join(' '));
		try {
			app = hydrate(TreeLazyTest, { target: target as HTMLElement, props });
			flushSync();
			await tick();
		} finally {
			console.warn = warn;
		}

		expect(messages.filter((message) => /hydrat/i.test(message))).toEqual([]);
		expect(checked('labs')).toBe('mixed');
		expect(mounts('march')).toBe(0);

		idle.runAll();
		await tick();
		expect(checked('labs')).toBe('mixed');
		expect(mounts('march')).toBe(1);
	});

	it('paints an unhinted branch unchecked from the server, then mixed once it registers', async () => {
		const props = { selectionPropagation: 'descendants' as const, selectedKeys: ['april'] };
		await serve(props);
		expect(checked('labs')).toBe('false');

		app = hydrate(TreeLazyTest, { target: target as HTMLElement, props });
		flushSync();
		expect(checked('labs')).toBe('false');

		idle.runAll();
		await expect.poll(() => checked('labs')).toBe('mixed');
	});
});
