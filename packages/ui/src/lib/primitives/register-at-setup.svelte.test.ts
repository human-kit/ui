import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import RegisterProbeTest from './register-probe-test.svelte';
import RegisterSwapDrawerTest from './register-swap-drawer-test.svelte';
import RegisterSwapGroupTest from './register-swap-group-test.svelte';
import RegisterSwapPartsTest from './register-swap-parts-test.svelte';
import RegisterSwapSortableTest from './register-swap-sortable-test.svelte';

const content = () => document.querySelector<HTMLElement>('[data-testid="content"]')!;
const labelledBy = () => content().getAttribute('aria-labelledby');
const idOf = (testId: string) => document.querySelector(`[data-testid="${testId}"]`)?.id;

describe('registerAtSetup with Drawer.Title', () => {
	it('names the drawer after a title that replaces another one while the page mounts', async () => {
		await render(RegisterSwapDrawerTest, { swapAtMount: true });
		await expect.poll(() => idOf('own')).toBeTruthy();
		await expect.poll(labelledBy).toBe(idOf('own'));
	});

	it('names the drawer after a swap later', async () => {
		const api: Record<string, () => void> = {};
		await render(RegisterSwapDrawerTest, { api });
		await expect.poll(labelledBy).toBe(idOf('title-0'));
		api.swap();
		await expect.poll(() => idOf('own')).toBeTruthy();
		await expect.poll(labelledBy).toBe(idOf('own'));
	});

	it('names the drawer after a swap with the same id on the two titles', async () => {
		const api: Record<string, () => void> = {};
		await render(RegisterSwapDrawerTest, { api, ids: ['same'], ownId: 'same' });
		await expect.poll(labelledBy).toBe('same');
		api.swap();
		await expect.poll(() => idOf('own')).toBe('same');
		await expect.poll(labelledBy).toBe('same');
	});

	it('names the drawer after a swap with the same id at the mount', async () => {
		await render(RegisterSwapDrawerTest, { swapAtMount: true, ids: ['same'], ownId: 'same' });
		await expect.poll(() => idOf('own')).toBe('same');
		await expect.poll(labelledBy).toBe('same');
	});

	it('leaves no name when the only title is removed', async () => {
		const api: Record<string, (...args: never[]) => void> = {};
		await render(RegisterSwapDrawerTest, { api });
		await expect.poll(labelledBy).toBeTruthy();
		(api.remove as (index: number) => void)(0);
		await expect.poll(labelledBy).toBeNull();
	});

	it.each([0, 1])('keeps the other title when title %i of two is removed', async (removed) => {
		const api: Record<string, (...args: never[]) => void> = {};
		await render(RegisterSwapDrawerTest, { api, ids: [undefined, undefined] });
		const ids = [idOf('title-0'), idOf('title-1')];
		await expect.poll(labelledBy).toBe(ids.join(' '));
		(api.remove as (index: number) => void)(removed);
		await expect.poll(labelledBy).toBe(ids[1 - removed]);
	});

	it('follows a change of id', async () => {
		const api: Record<string, (...args: never[]) => void> = {};
		await render(RegisterSwapDrawerTest, { api });
		await expect.poll(labelledBy).toBeTruthy();
		flushSync();
		(api.setId as (id: string) => void)('renamed');
		await expect.poll(labelledBy).toBe('renamed');
	});
});

describe('registerAtSetup', () => {
	it('registers in setup, before any effect runs', () => {
		const log: string[] = [];
		const target = document.createElement('div');
		const app = mount(RegisterProbeTest, {
			target,
			props: {
				id: 'a',
				register: (key: string) => (log.push(`+${key}`), () => log.push(`-${key}`))
			}
		});
		expect(log).toEqual(['+a']);
		unmount(app);
	});

	it('unregisters a part that leaves before its first effect runs', () => {
		const log: string[] = [];
		const target = document.createElement('div');
		const app = mount(RegisterProbeTest, {
			target,
			props: {
				id: 'a',
				register: (key: string) => (log.push(`+${key}`), () => log.push(`-${key}`))
			}
		});
		// Nothing flushed the effects of the part: it is destroyed first.
		unmount(app);
		expect(log).toEqual(['+a', '-a']);
	});

	it('follows a change of the key, and unregisters the last key on destroy', () => {
		const log: string[] = [];
		const target = document.createElement('div');
		const props = $state({
			id: 'a',
			register: (key: string) => (log.push(`+${key}`), () => log.push(`-${key}`))
		});
		const app = mount(RegisterProbeTest, { target, props });
		flushSync();
		props.id = 'b';
		flushSync();
		expect(log).toEqual(['+a', '-a', '+b']);
		unmount(app);
		expect(log).toEqual(['+a', '-a', '+b', '-b']);
	});
});

describe('registerAtSetup with CheckboxGroup.Label', () => {
	const root = () => document.querySelector<HTMLElement>('[data-testid="root"]')!;
	const labelledBy = () => root().getAttribute('aria-labelledby');
	const idOf = (testId: string) => document.querySelector(`[data-testid="${testId}"]`)?.id;

	it('names the group after a label that replaces another one while the page mounts', async () => {
		await render(RegisterSwapGroupTest, { swapAtMount: true });
		await expect.poll(() => idOf('own')).toBeTruthy();
		await expect.poll(labelledBy).toBe(idOf('own'));
	});

	it('names the group after a swap later, and with the same id on the two labels', async () => {
		const api: { swap?: () => void } = {};
		await render(RegisterSwapGroupTest, { api, ids: ['same'], ownId: 'same' });
		await expect.poll(labelledBy).toBe('same');
		api.swap?.();
		await expect.poll(() => idOf('own')).toBe('same');
		await expect.poll(labelledBy).toBe('same');
	});

	it.each([0, 1])('keeps the other label when label %i of two is removed', async (removed) => {
		const api: { remove?: (index: number) => void } = {};
		await render(RegisterSwapGroupTest, { api, ids: [undefined, undefined] });
		const ids = [idOf('label-0'), idOf('label-1')];
		await expect.poll(labelledBy).toBe(ids.join(' '));
		api.remove?.(removed);
		await expect.poll(labelledBy).toBe(ids[1 - removed]);
	});

	it('leaves no name when the only label is removed', async () => {
		const api: { remove?: (index: number) => void } = {};
		await render(RegisterSwapGroupTest, { api });
		await expect.poll(labelledBy).toBeTruthy();
		api.remove?.(0);
		await expect.poll(labelledBy).toBeNull();
	});
});

describe('registerAtSetup with Sortable.List', () => {
	const order = () => document.querySelector('[data-testid="order"]')?.textContent;

	async function moveFirstItemDown() {
		await userEvent.tab();
		expect(document.activeElement).toBe(document.querySelector('[data-testid="item-a"]'));
		await userEvent.keyboard(' {ArrowDown}{Enter}');
		await expect.poll(order).toBe('b,a,c');
	}

	it.each([
		['first', 'second'],
		['same', 'same']
	] as [string, string][])(
		'moves an item in a list that replaces another one while the page mounts (ids %s)',
		async (...listIds) => {
			await render(RegisterSwapSortableTest, { swapAtMount: true, listIds });
			await expect.poll(() => document.querySelector('[data-testid="own-list"]')).not.toBeNull();
			expect(document.querySelector('[data-testid="default-list"]')).toBeNull();
			await moveFirstItemDown();
		}
	);

	it('moves an item in a list that replaces another one later', async () => {
		const api: { swap?: () => void } = {};
		await render(RegisterSwapSortableTest, { api });
		await expect.poll(() => document.querySelector('[data-testid="default-list"]')).not.toBeNull();
		api.swap?.();
		await expect.poll(() => document.querySelector('[data-testid="own-list"]')).not.toBeNull();
		await moveFirstItemDown();
	});
});

// Parts that keep their own registration, not `registerAtSetup`, share the same root code.
describe.each(['Progress', 'RadioGroup', 'Slider'] as const)('labels of %s', (part) => {
	const root = () => document.querySelector<HTMLElement>('[data-testid="root"]')!;
	const labelledBy = () => root().getAttribute('aria-labelledby');
	const idOf = (testId: string) => document.querySelector(`[data-testid="${testId}"]`)?.id;

	it('names the root after a label that replaces another one while the page mounts', async () => {
		await render(RegisterSwapPartsTest, { part, swapAtMount: true });
		await expect.poll(() => idOf('own')).toBeTruthy();
		await expect.poll(labelledBy).toBe(idOf('own'));
	});

	it('names the root after a swap later, also with the same id on the two labels', async () => {
		const api: { swap?: () => void } = {};
		await render(RegisterSwapPartsTest, { part, api, ids: ['same'], ownId: 'same' });
		await expect.poll(labelledBy).toBe('same');
		api.swap?.();
		await expect.poll(() => idOf('own')).toBe('same');
		await expect.poll(labelledBy).toBe('same');
	});

	it('names the root after a swap at the mount with the same id on the two labels', async () => {
		await render(RegisterSwapPartsTest, { part, swapAtMount: true, ids: ['same'], ownId: 'same' });
		await expect.poll(() => idOf('own')).toBe('same');
		await expect.poll(labelledBy).toBe('same');
	});

	it('leaves no name when the only label is removed', async () => {
		const api: { remove?: (index: number) => void } = {};
		await render(RegisterSwapPartsTest, { part, api });
		await expect.poll(labelledBy).toBeTruthy();
		api.remove?.(0);
		await expect.poll(labelledBy).toBeNull();
	});
});
