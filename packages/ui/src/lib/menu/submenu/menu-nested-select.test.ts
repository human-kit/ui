import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuNestedSelectTest, { type NestedSelectOptions } from './menu-nested-select-test.svelte';

type Select = 'press' | 'touch' | 'Enter' | 'Space' | 'typeahead';

const openMenus = () => document.querySelectorAll('[role="menu"][data-state="open"]').length;
const mountedMenus = () => document.querySelectorAll('[role="menu"]').length;
const rootTrigger = () => document.querySelector<HTMLElement>('[data-testid="root-trigger"]')!;
const focusedText = () => document.activeElement?.textContent?.trim();
const frames = async (count: number) => {
	for (let i = 0; i < count; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};
const row = (text: string) =>
	[
		...document.querySelectorAll<HTMLElement>(
			'[data-navigation-item]:is([role^="menuitem"], [role="option"])'
		)
	].find((element) => element.textContent?.trim() === text)!;

function touch(element: HTMLElement) {
	const box = element.getBoundingClientRect();
	const init = {
		bubbles: true,
		cancelable: true,
		pointerId: 2,
		pointerType: 'touch',
		isPrimary: true,
		clientX: box.x + box.width / 2,
		clientY: box.y + box.height / 2
	};
	for (const type of ['pointerover', 'pointerdown', 'pointerup', 'pointerout']) {
		element.dispatchEvent(new PointerEvent(type, init));
	}
	element.dispatchEvent(new PointerEvent('click', init));
}

/** Opens the root menu and each submenu, and gives the log of what happens after that. */
async function openAll(options: NestedSelectOptions) {
	const log: string[] = [];
	await render(MenuNestedSelectTest, {
		options: {
			...options,
			onAction: () => log.push('action'),
			onOpenChange: (level, open, { reason }) => log.push(`${level} ${open ? 'open' : reason}`)
		}
	});
	// A test before this one leaves the mouse where the rows open, and its hover would move the focus.
	await userEvent.hover(document.querySelector('[data-testid="pointer-rest"]')!);
	rootTrigger().focus();
	await userEvent.keyboard(options.kind === 'context' ? '{Shift>}{F10}{/Shift}' : '{Enter}');
	for (let level = 1; level <= options.depth; level++) {
		await expect.poll(focusedText).toBe(`Level ${level}`);
		await userEvent.keyboard('{ArrowRight}');
	}
	await expect.poll(focusedText).toBe('Choice');
	expect(openMenus()).toBe(options.depth + 1);
	log.length = 0;
	return log;
}

async function choose(how: Select = 'Enter') {
	if (how === 'press') await userEvent.click(row('Choice'));
	else if (how === 'touch') touch(row('Choice'));
	else if (how === 'typeahead') {
		await userEvent.keyboard('o');
		await expect.poll(focusedText).toBe('Other');
		await userEvent.keyboard('c');
		// The search keeps its text for a moment: a new one starts after that.
		if (focusedText() !== 'Choice') {
			await new Promise((resolve) => setTimeout(resolve, 600));
			await userEvent.keyboard('c');
		}
		await expect.poll(focusedText).toBe('Choice');
		await userEvent.keyboard('{Enter}');
	} else await userEvent.keyboard(how === 'Enter' ? '{Enter}' : ' ');
}

/** Each level closes one time, the deepest one first, and the focus is on the root trigger. */
async function expectAllClosed(log: string[], depth: number, before = ['action']) {
	await expect.poll(mountedMenus).toBe(0);
	await expect.poll(() => document.activeElement).toBe(rootTrigger());
	await frames(4);
	expect(document.activeElement).toBe(rootTrigger());
	const levels = Array.from({ length: depth + 1 }, (_, i) => `${depth - i} item-select`);
	expect(log).toEqual([...before, ...levels]);
}

describe('a selection in a nested menu', () => {
	afterEach(() => {
		document
			.querySelectorAll('[data-drawer-content], [data-drawer-overlay], [role="menu"]')
			.forEach((node) => node.remove());
	});

	describe.each(['menu', 'context', 'menubar', 'sheet'] as const)('%s', (kind) => {
		it.each([0, 1, 2, 3, 4])('closes each level, with %i submenus', async (depth) => {
			const log = await openAll({ kind, depth });
			await choose();
			await expectAllClosed(log, depth);
		});

		it.each(['press', 'touch', 'Space', 'typeahead'] as const)('closes by %s', async (how) => {
			const log = await openAll({ kind, depth: 2 });
			await choose(how);
			await expectAllClosed(log, 2);
		});

		it('closes with an exit animation', async () => {
			const log = await openAll({ kind, depth: 3, motion: true });
			await choose('press');
			await expectAllClosed(log, 3);
		});

		it.each(['checkbox', 'radio'] as const)('follows closeOnSelect of a %s item', async (item) => {
			const log = await openAll({ kind, depth: 2, item, closeOnSelect: false });
			await choose();
			await frames(4);
			expect(log).toEqual(['action']);
			expect(openMenus()).toBe(3);
		});

		it.each(['checkbox', 'radio'] as const)('closes with a %s item', async (item) => {
			const log = await openAll({ kind, depth: 2, item, closeOnSelect: true });
			await choose();
			await expectAllClosed(log, 2);
		});
	});

	it('closes each level after a pick in a list', async () => {
		const log = await openAll({ depth: 3, item: 'listbox' });
		await choose();
		await expectAllClosed(log, 3);
	});

	describe.each(['menu', 'sheet'] as const)('open from the page, %s', (kind) => {
		it.each([[[0]], [[1]], [[2]], [[3]], [[0, 1, 2, 3]]])('levels %j', async (controlled) => {
			const log = await openAll({ kind, depth: 3, controlled });
			await choose();
			await expectAllClosed(log, 3);
		});
	});

	describe('a level that refuses the close', () => {
		it('keeps the root open, with the focus on the row of the submenu', async () => {
			const log = await openAll({ depth: 3, refuses: [0] });
			await choose();
			await expect.poll(openMenus).toBe(1);
			await expect.poll(focusedText).toBe('Level 1');
			expect(log).toEqual([
				'action',
				'3 item-select',
				'2 item-select',
				'1 item-select',
				'0 item-select'
			]);
		});

		it.each([1, 2, 3])('goes away with the root when it is the level %i', async (level) => {
			const log = await openAll({ depth: 3, refuses: [level] });
			await choose();
			await expectAllClosed(log, 3);
		});
	});

	it.each([0, 1, 2])(
		'gives the focus back when the page closes the root in `onAction`, with %i submenus',
		async (depth) => {
			const log = await openAll({ depth, closesRootOnAction: true });
			await choose();
			await expect.poll(mountedMenus).toBe(0);
			await expect.poll(() => document.activeElement).toBe(rootTrigger());
			// The page closed the root, thus the menu does not report that level.
			const levels = Array.from({ length: depth }, (_, i) => `${depth - i} item-select`);
			expect(log).toEqual(['action', ...levels]);
		}
	);

	// Some apps close the parent of each submenu from `onOpenChange`: they had to before.
	describe.each(['context', 'state'] as const)(
		'with a page that closes the parents, by %s',
		(cascade) => {
			describe.each(['menu', 'sheet'] as const)('%s', (kind) => {
				it.each([1, 2, 3, 4])('closes each level one time, with %i submenus', async (depth) => {
					const log = await openAll({ kind, depth, cascade });
					await choose('press');
					await expectAllClosed(log, depth);
				});
				it('closes with an exit animation', async () => {
					const log = await openAll({ kind, depth: 3, cascade, motion: true });
					await choose();
					await expectAllClosed(log, 3);
				});
			});
		}
	);
});
