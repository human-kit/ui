import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import {
	bar,
	focusedText,
	openNames,
	panels,
	restCursor,
	tabStops,
	trigger
} from '../../test-utils/menubar.js';
import type { MenubarChangeDetails, MenubarValue } from '../index.js';
import MenubarTest from '../root/menubar-test.svelte';

restCursor();

describe('Menubar.Content keyboard', () => {
	it('goes to the next and the previous menu and keeps one open', async () => {
		const onChange = vi.fn();
		await render(MenubarTest, { onChange });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		expect(openNames()).toEqual(['Edit']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('Wrap');
		expect(openNames()).toEqual(['View']);
		// One report for each move, with no `null` between two menus.
		expect(onChange.mock.calls.map(([value]) => value)).toEqual(['file', 'edit', 'file', 'view']);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(focusedText()).toBe('Wrap');
	});

	it('gives the cause of each change, and the consumer can stop it', async () => {
		const seen: [MenubarValue | null, string][] = [];
		let refuse: MenubarValue | null | undefined;
		await render(MenubarTest, {
			onChange: (value: MenubarValue | null, details: MenubarChangeDetails) => {
				seen.push([value, details.reason]);
				if (value === refuse) details.cancel();
			}
		});
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		refuse = 'edit';
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual(['File']);
		expect(focusedText()).toBe('New');
		refuse = null;
		await userEvent.keyboard('{Escape}');
		expect(openNames()).toEqual(['File']);
		refuse = undefined;
		await userEvent.keyboard('{Escape}');
		await expect.poll(openNames).toEqual([]);
		await expect.poll(focusedText).toBe('File');
		refuse = 'file';
		await userEvent.keyboard('{Enter}');
		expect(openNames()).toEqual([]);
		expect(seen.map(([value]) => value)).toEqual(['file', 'edit', null, null, 'file']);
		expect(seen.slice(1, 4).map(([, reason]) => reason)).toEqual([
			'keyboard',
			'escape-key',
			'escape-key'
		]);
	});

	it('marks the two panels of a move between open menus', async () => {
		const styles = document.createElement('style');
		styles.textContent =
			'@keyframes mb-fade { to { opacity: 0 } } ' +
			'[data-menubar-content][data-exiting] { animation: mb-fade 300ms; }';
		document.head.append(styles);
		const all = () => [...document.querySelectorAll<HTMLElement>('[data-menubar-content]')];
		const marks = () =>
			all().map((panel) => [panel.dataset.state, panel.hasAttribute('data-switching')]);
		try {
			await render(MenubarTest);
			trigger('Edit').focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(focusedText).toBe('Undo');
			expect(marks()).toEqual([['open', false]]);
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(focusedText).toBe('New');
			expect(marks().sort()).toEqual([
				['closed', true],
				['open', true]
			]);
			await expect.poll(marks).toEqual([['open', true]]);
			// A submenu is not a part of the move.
			await userEvent.keyboard('{ArrowDown}{ArrowRight}');
			await expect.poll(focusedText).toBe('Email');
			expect(marks().sort()).toEqual([
				['open', false],
				['open', true]
			]);
			// The close of the bar is not a move.
			await userEvent.keyboard('{Escape}{Escape}');
			await expect.poll(openNames).toEqual([]);
			expect(marks().every(([, mark]) => !mark)).toBe(true);
		} finally {
			styles.remove();
		}
	});

	it('changes the menu with no motion, and the last one goes out with its transition', async () => {
		const styles = document.createElement('style');
		styles.textContent = `
			[data-menubar-content] { transition: opacity 300ms; }
			[data-menubar-content][data-ending-style] { opacity: 0; }
			[data-menubar-content][data-instant] { transition: none; }`;
		document.head.append(styles);
		const names = () =>
			[...document.querySelectorAll('[data-menubar-content]')].map((panel) =>
				panel.querySelector('[role="menuitem"]')?.textContent?.trim()
			);
		try {
			await render(MenubarTest);
			trigger('Edit').focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(focusedText).toBe('Undo');
			let most = 0;
			let live = true;
			const count = () => {
				most = Math.max(most, names().length);
				if (live) requestAnimationFrame(count);
			};
			requestAnimationFrame(count);
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(focusedText).toBe('New');
			await new Promise((resolve) => setTimeout(resolve, 100));
			live = false;
			expect(most).toBe(1);
			expect(names()).toEqual(['New']);
			await userEvent.keyboard('{Escape}');
			await expect.poll(openNames).toEqual([]);
			const panel = document.querySelector('[data-menubar-content]')!;
			expect(panel.hasAttribute('data-ending-style')).toBe(true);
			expect(panel.hasAttribute('data-instant')).toBe(false);
			await expect.poll(names).toEqual([]);
		} finally {
			styles.remove();
		}
	});

	it('keeps the menu open at the ends without loop', async () => {
		await render(MenubarTest, { loop: false });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowLeft}');
		expect(openNames()).toEqual(['File']);
		expect(focusedText()).toBe('New');
	});

	it('opens and closes a submenu, and goes to the next menu from it', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowDown}{ArrowRight}');
		await expect.poll(focusedText).toBe('Email');
		expect(openNames()).toEqual(['File', 'Share']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('Share');
		expect(openNames()).toEqual(['File']);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Email');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		await expect.poll(openNames).toEqual(['Edit']);
		await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(1);
	});

	it('leaves the arrow keys to a field in the panel', async () => {
		await render(MenubarTest, { defaultValue: 'edit' });
		await expect.poll(() => panels().length).toBe(1);
		const input = document.querySelector<HTMLInputElement>('input[aria-label="Find"]')!;
		input.closest('[role="menuitem"]')!.removeAttribute('role');
		input.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual(['Edit']);
		expect(document.activeElement).toBe(input);
	});

	it('returns the focus to the trigger with Escape', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement).toBe(trigger('Edit'));
		expect(trigger('Edit').getAttribute('data-focus-visible')).toBe('true');
		expect(tabStops()).toEqual(['Edit']);
		// The bar is closed: the arrow keys only move the focus.
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual([]);
		expect(focusedText()).toBe('View');
	});

	it('follows fast presses through the menus', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		for (let i = 0; i < 4; i++) {
			document.activeElement!.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
			);
		}
		await expect.poll(openNames).toEqual(['Edit']);
		await expect.poll(focusedText).toBe('Undo');
	});

	it('runs an item and closes', async () => {
		const onAction = vi.fn();
		await render(MenubarTest, { onAction });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{Enter}');
		expect(onAction).toHaveBeenCalledExactlyOnceWith('new');
		await expect.poll(() => document.activeElement).toBe(trigger('File'));
		expect(openNames()).toEqual([]);
	});
});

describe('Menubar right to left', () => {
	it('swaps the arrow keys of the bar and of the submenus', async () => {
		await render(MenubarTest, { dir: 'rtl' });
		trigger('File').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(focusedText()).toBe('Edit');
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await expect.poll(focusedText).toBe('New');
		expect(panels()[0].getAttribute('dir')).toBe('rtl');

		await userEvent.keyboard('{ArrowDown}{ArrowLeft}');
		await expect.poll(focusedText).toBe('Email');
		await expect
			.poll(() => document.querySelectorAll('[role="menu"]')[1]?.getAttribute('data-placement'))
			.toBe('left');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Share');
		expect(openNames()).toEqual(['File']);
		// The key that goes back does not open the submenu again: it goes to the menu before.
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(openNames).toEqual(['View']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(openNames).toEqual(['File']);
	});
});

describe('Menubar vertical', () => {
	it('moves with the up and down keys, and opens at the side', async () => {
		await render(MenubarTest, { orientation: 'vertical' });
		expect(bar().getAttribute('aria-orientation')).toBe('vertical');
		trigger('File').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedText()).toBe('Edit');
		await userEvent.keyboard('{ArrowUp}{ArrowRight}');
		await expect.poll(focusedText).toBe('New');
		await expect.poll(() => panels()[0].getAttribute('data-placement')).toBe('right');
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual(['File']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement).toBe(trigger('File'));
		expect(openNames()).toEqual([]);
	});

	it.each([
		['ltr', '{ArrowRight}', '{ArrowLeft}', 'right'],
		['rtl', '{ArrowLeft}', '{ArrowRight}', 'left']
	] as const)(
		'goes into a submenu and out of the bar, one level for each key, in %s',
		async (dir, into, out, side) => {
			await render(MenubarTest, { orientation: 'vertical', dir });
			await userEvent.click(trigger('File'));
			await expect.poll(() => panels()[0]?.getAttribute('data-placement')).toBe(side);
			// In the panel the up and down keys go to its items, and not to the next menu.
			await userEvent.keyboard('{ArrowDown}{ArrowDown}');
			await expect.poll(focusedText).toBe('Share');
			await userEvent.keyboard(into);
			await expect.poll(focusedText).toBe('Email');
			await expect.poll(() => panels()[1]?.getAttribute('data-placement')).toBe(side);
			await userEvent.keyboard(out);
			await expect.poll(focusedText).toBe('Share');
			expect(openNames()).toEqual(['File']);
			await userEvent.keyboard(out);
			await expect.poll(openNames).toEqual([]);
			await expect.poll(() => document.activeElement).toBe(trigger('File'));
			await userEvent.keyboard('{ArrowUp}');
			expect(focusedText()).toBe('View');
		}
	);

	it('puts the first row of each level on the line of its row in the parent', async () => {
		await render(MenubarTest, { orientation: 'vertical' });
		const css = document.createElement('style');
		css.textContent = '[role="menu"] { padding: 7px; border: 3px solid; }';
		document.head.append(css);
		try {
			const top = (element: Element) => element.getBoundingClientRect().top;
			const firstRow = (level: number) => panels()[level].querySelector('[role^="menuitem"]')!;
			await userEvent.click(trigger('File'));
			await expect.poll(() => panels()[0]?.getAttribute('data-placement')).toBe('right');
			expect(top(firstRow(0))).toBeCloseTo(top(trigger('File')), 0);
			await userEvent.keyboard('{ArrowDown}{ArrowDown}');
			await expect.poll(focusedText).toBe('Share');
			const share = document.activeElement!;
			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => panels()[1]?.getAttribute('data-placement')).toBe('right');
			expect(top(firstRow(1))).toBeCloseTo(top(share), 0);
		} finally {
			css.remove();
		}
	});

	it('opens under the row when no side has room, and hides no part of the row', async () => {
		await page.viewport(260, 700);
		try {
			await render(MenubarTest, { orientation: 'vertical' });
			const css = document.createElement('style');
			css.textContent = '[role="menu"] { width: 200px; }';
			document.head.append(css);
			await userEvent.click(trigger('File'));
			await expect.poll(() => panels()[0]?.getAttribute('data-placement')).toBe('bottom');
			const panel = panels()[0].getBoundingClientRect();
			expect(panel.top).toBeGreaterThanOrEqual(trigger('File').getBoundingClientRect().bottom - 1);
			expect(panel.left).toBeCloseTo(bar().getBoundingClientRect().left, 0);
			for (const name of ['Edit', 'View']) {
				const row = trigger(name).getBoundingClientRect();
				expect(row.bottom <= panel.bottom + 1 || row.top >= panel.bottom - 1).toBe(true);
			}
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(openNames).toEqual([]);
			css.remove();
		} finally {
			await page.viewport(414, 896);
		}
	});

	it('opens with ArrowLeft in a right-to-left page', async () => {
		await render(MenubarTest, { orientation: 'vertical', dir: 'rtl' });
		trigger('File').focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('New');
		await expect.poll(() => panels()[0].getAttribute('data-placement')).toBe('left');
	});
});
