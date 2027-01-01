import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import AutocompleteTest from '../autocomplete/root/autocomplete-test.svelte';
import ComboBoxTest from '../combobox/root/combobox-test.svelte';
import MenuTest from '../menu/root/menu-test.svelte';
import ListBoxTest from '../listbox/root/listbox-test.svelte';
import SelectTest from '../select/root/select-test.svelte';
import TransferListTest from '../transfer-list/root/transfer-list-test.svelte';
import TreeTest from '../tree/root/tree-test.svelte';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const rows = () =>
	[...document.querySelectorAll<HTMLElement>('[role="option"], [role="treeitem"]')].filter(
		(row) => row.getClientRects().length > 0
	);
const hovered = () => rows().filter((row) => row.hasAttribute('data-hovered'));
/** The rows that a consumer paints as the current one, from the pointer or from the keyboard. */
const highlighted = () =>
	rows().filter((row) => row.matches('[data-hovered], [data-focus-visible]'));
const focused = () => rows().find((row) => row.hasAttribute('data-focused'));

const lists: { name: string; open: () => Promise<unknown> }[] = [
	{
		name: 'ListBox',
		open: async () => await render(ListBoxTest, { selectionMode: 'multiple' })
	},
	{
		name: 'Select',
		open: async () => {
			await render(SelectTest, { selectionMode: 'multiple' });
			await userEvent.click(document.querySelector('.select-trigger')!);
		}
	},
	{
		name: 'ComboBox',
		open: async () => {
			await render(ComboBoxTest);
			await userEvent.click(document.querySelector('input')!);
		}
	},
	{
		name: 'Autocomplete',
		open: async () => {
			await render(AutocompleteTest, { selectionMode: 'multiple' });
			await userEvent.click(document.querySelector('input')!);
		}
	},
	{ name: 'TransferList', open: async () => await render(TransferListTest) },
	{
		name: 'Tree',
		open: async () => await render(TreeTest, { selectionMode: 'multiple' })
	}
];

/** Holds the pointer away from the rows that render, until a test moves it. */
let shield: HTMLElement;

describe('the hover of a row and the keyboard', () => {
	beforeEach(async () => {
		shield = document.body.appendChild(document.createElement('div'));
		shield.style.cssText = 'position:fixed;right:0;bottom:0;width:40px;height:40px;z-index:9999';
		await userEvent.hover(shield);
	});

	afterEach(() => shield.remove());

	describe.each(lists)('$name', ({ name, open }) => {
		beforeEach(async () => {
			await open();
			await expect.poll(() => rows().length).toBeGreaterThan(3);
		});

		it('ends the hover at a key press, and starts it again when the pointer moves', async () => {
			const row = rows()[1];
			await userEvent.hover(row, { position: { x: 12, y: 8 } });
			// The lists with a DOM focus need it before a key gets to them.
			if (!document.querySelector('input:focus')) {
				await userEvent.click(row, { position: { x: 12, y: 8 } });
			}
			await expect.poll(() => hovered().length).toBe(1);

			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => hovered().length).toBe(0);
			await expect.poll(() => highlighted().length).toBe(1);
			expect(focused()).toBe(rows()[2]);

			// A few pixels, in the row that the pointer never left.
			await userEvent.hover(row, { position: { x: 16, y: 8 } });
			await expect.poll(hovered).toEqual([row]);
			if (name !== 'Tree') expect(highlighted()).toEqual([row]);
		});

		it('gives no hover to the row that a scroll puts under a still pointer', async () => {
			const list = rows()[0].closest<HTMLElement>('[role="listbox"], [role="tree"]')!;
			list.style.maxHeight = `${rows()[0].offsetHeight * 2.5}px`;
			list.style.overflow = 'auto';
			list.style.position = 'relative';
			const row = rows()[1];
			await userEvent.hover(row, { position: { x: 12, y: 8 } });
			if (!document.querySelector('input:focus')) {
				await userEvent.click(row, { position: { x: 12, y: 8 } });
			}

			await userEvent.keyboard('{ArrowDown>5/}');
			await expect.poll(() => list.scrollTop).toBeGreaterThan(0);
			const last = focused();
			// The browser sends the enter events of the new row some frames after the scroll.
			await wait(250);
			expect(hovered()).toEqual([]);
			expect(focused()).toBe(last);
		});
	});

	it('keeps the hover while only a modifier is down', async () => {
		await render(ListBoxTest, { selectionMode: 'multiple' });
		await userEvent.hover(rows()[1]);
		await expect.poll(() => hovered().length).toBe(1);
		await userEvent.keyboard('{Shift>}');
		expect(hovered().length).toBe(1);
		await userEvent.keyboard('{/Shift}');
	});

	/** The rows of the open list or menu, and the row that has the focus or the highlight. */
	const items = () =>
		[...document.querySelectorAll<HTMLElement>('[role="option"], [role="menuitem"]')].filter(
			(item) => item.getClientRects().length > 0 && !item.closest('[inert]')
		);
	const current = () =>
		items()
			.filter((item) => item.matches('[data-focused], [data-hovered], [data-highlighted]'))
			.map((item) => items().indexOf(item));

	const popups = [
		{
			name: 'Select',
			mount: async () => await render(SelectTest),
			anchor: () => document.querySelector<HTMLElement>('.select-trigger')!
		},
		{
			name: 'ComboBox',
			mount: async () => await render(ComboBoxTest),
			anchor: () => document.querySelector<HTMLElement>('input')!
		},
		{
			name: 'Menu',
			mount: async () => await render(MenuTest, { withSubmenu: true }),
			anchor: () => document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!
		}
	];

	describe.each(popups)('$name, opened above a still pointer', ({ mount, anchor }) => {
		let place: { x: number; y: number };

		/** Puts the pointer where the third row will be, while the list is closed. */
		beforeEach(async () => {
			await mount();
			anchor().focus();
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => items().length).toBeGreaterThan(3);
			await wait(100);
			const box = items()[2].getBoundingClientRect();
			place = { x: Math.round(box.left + 12), y: Math.round(box.top + 8) };
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => items().length).toBe(0);
			shield.style.cssText = `position:fixed;left:${place.x - 20}px;top:${place.y - 20}px;width:40px;height:40px`;
			await userEvent.hover(shield);
			shield.style.display = 'none';
			anchor().focus();
		});

		it('keeps the highlight where the keyboard put it', async () => {
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => items().length).toBeGreaterThan(3);
			// The browser sends the enter events of the row some frames after the list opens.
			await wait(250);
			expect(document.elementFromPoint(place.x, place.y)?.closest('[role]')).toBe(items()[2]);
			expect(current()).not.toContain(2);
			const first = current()[0] ?? -1;

			await userEvent.keyboard('{ArrowDown}');
			await wait(100);
			expect(current()).toHaveLength(1);
			expect(current()[0]).toBeGreaterThan(first);
		});

		it('gives the highlight to the row when the pointer moves', async () => {
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => items().length).toBeGreaterThan(3);
			await wait(100);
			await userEvent.hover(items()[2], { position: { x: 18, y: 10 } });
			await expect.poll(current).toContain(2);
		});

		it('takes a click of the still pointer', async () => {
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => items().length).toBeGreaterThan(3);
			await wait(100);
			await userEvent.click(items()[2], { position: { x: 20, y: 20 - 8 } });
			await expect.poll(() => items().length).toBe(0);
		});
	});

	it('Menu: an open that no key did gives no highlight under a still pointer', async () => {
		await render(MenuTest);
		const trigger = document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
		await userEvent.click(trigger);
		await expect.poll(() => items().length).toBeGreaterThan(3);
		const box = items()[2].getBoundingClientRect();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => items().length).toBe(0);
		shield.style.cssText = `position:fixed;left:${box.left}px;top:${box.top}px;width:24px;height:16px`;
		await userEvent.hover(shield);
		shield.style.display = 'none';

		trigger.click();
		await expect.poll(() => items().length).toBeGreaterThan(3);
		await wait(250);
		expect(current()).toEqual([]);
	});

	it('Menu: a scroll by the keyboard does not give the highlight to the row under it', async () => {
		await render(MenuTest);
		const trigger = document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
		await userEvent.click(trigger);
		await expect.poll(() => items().length).toBeGreaterThan(3);
		const menu = document.querySelector<HTMLElement>('[role="menu"]')!;
		menu.style.height = `${items()[0].offsetHeight * 2}px`;
		menu.style.overflow = 'auto';
		await userEvent.hover(items()[0], { position: { x: 12, y: 8 } });
		await userEvent.keyboard('{End}');
		await expect.poll(() => menu.scrollTop).toBeGreaterThan(0);
		await wait(250);
		expect(current()).toEqual([items().length - 1]);
	});

	describe('on a page where the pointer has sent no event', () => {
		const event = (type: string, clientX: number) =>
			new PointerEvent(type, { clientX, clientY: 10, bubbles: true });
		let page = 0;
		/** A new instance of the module, as at the load of a page. */
		const load = async (): Promise<typeof import('./pointer-hover.js')> =>
			import(/* @vite-ignore */ `./pointer-hover.ts?page=${++page}`);

		it('gives no hover to the first row under the pointer after a key press', async () => {
			const { enterHoverRow } = await load();
			const start = vi.fn();
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

			expect(enterHoverRow(event('pointerover', 10), { key: 1, start, stop() {} })).toBe(false);
			// The browser sends a move at the same position after the enter events.
			window.dispatchEvent(event('pointermove', 10));
			expect(start).not.toHaveBeenCalled();

			window.dispatchEvent(event('pointermove', 11));
			expect(start).toHaveBeenCalledOnce();
		});

		it('gives the hover to the first row when no key came before', async () => {
			const { enterHoverRow, holdHover } = await load();
			// A list that is on the page from the start.
			holdHover();
			expect(enterHoverRow(event('pointerover', 10), { key: 1, start() {}, stop() {} })).toBe(true);
		});
	});
});
