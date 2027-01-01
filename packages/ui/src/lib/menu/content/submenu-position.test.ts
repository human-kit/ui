import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SubmenuPositionTest from './submenu-position-test.svelte';

const part = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const rect = (element: Element) => element.getBoundingClientRect();

async function openSubmenu(props: Record<string, unknown> = {}) {
	const result = await render(SubmenuPositionTest, props);
	document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click();
	await expect.poll(() => !!part('row')).toBe(true);
	part('row').click();
	await expect.poll(() => part('child')?.style.left).toMatch(/px$/);
	return result;
}

/** The names of the rows of the parent that the submenu hides only in part. */
function cutRows(parent = 'parent', panel = 'child') {
	const child = rect(part(panel));
	return [...part(parent).querySelectorAll<HTMLElement>('[data-navigation-item]')]
		.filter((row) => {
			const { top, bottom, left, right } = rect(row);
			const height = Math.min(bottom, child.bottom) - Math.max(top, child.top);
			const width = Math.min(right, child.right) - Math.max(left, child.left);
			if (height <= 1 || width <= 1) return false;
			return height < bottom - top - 1 || width < right - left - 1;
		})
		.map((row) => row.textContent);
}

function press(key: string) {
	document.activeElement!.dispatchEvent(
		new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
	);
}

/** A press of a finger, with the events in the order of the browser. */
function tap(element: HTMLElement) {
	const init = { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
	element.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
	element.dispatchEvent(new PointerEvent('pointerdown', init));
	element.dispatchEvent(new PointerEvent('pointerup', init));
	element.dispatchEvent(new PointerEvent('pointerleave', { ...init, bubbles: false }));
	element.dispatchEvent(new PointerEvent('click', init));
}

// The pointer stays where the test file before this one left it. On a row next to the trigger, it
// closed the submenu that the test had just opened.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

afterEach(() => {
	document.documentElement.removeAttribute('dir');
});

describe('Menu: the first row of a submenu is on the line of its trigger', () => {
	/** The space between the top of the trigger and the top of the content of the submenu. */
	const distance = () => {
		const child = part('child');
		const first = child.querySelector('.position-line, .position-row')!;
		return rect(first).top - rect(part('row')).top;
	};

	it.each(['item', 'label', 'separator'])('with a first part of type %s', async (first) => {
		await page.viewport(900, 700);
		await openSubmenu({ first });
		expect(part('child').dataset.placement).toBe('right');
		expect(Math.abs(distance())).toBeLessThan(1);
	});

	it('on the other side, when the submenu flips', async () => {
		await page.viewport(900, 700);
		await openSubmenu({ triggerStyle: 'right: 100px; top: 100px' });
		expect(part('child').dataset.placement).toBe('left');
		expect(Math.abs(distance())).toBeLessThan(1);
	});

	it('from right to left', async () => {
		document.documentElement.dir = 'rtl';
		await page.viewport(900, 700);
		await openSubmenu({ triggerStyle: 'right: 300px; top: 100px' });
		expect(part('child').dataset.placement).toBe('left');
		expect(Math.abs(distance())).toBeLessThan(1);
	});

	it('puts the last row on the line for an `end` placement', async () => {
		await page.viewport(900, 700);
		await openSubmenu({ placement: 'right-end', triggerStyle: 'left: 100px; top: 200px' });
		const last = [...part('child').querySelectorAll('.position-row')].at(-1)!;
		expect(Math.abs(rect(last).bottom - rect(part('row')).bottom)).toBeLessThan(1);
	});

	it('stays in the page when a collision moves it', async () => {
		await page.viewport(900, 420);
		await openSubmenu({ items: 11 });
		const { top, bottom } = rect(part('child'));
		expect(top).toBeGreaterThanOrEqual(7);
		expect(bottom).toBeLessThanOrEqual(413);
	});

	it.each([0, 4, 10])('gives the edge of the panel to an explicit offset of %s', async (offset) => {
		await page.viewport(900, 700);
		await openSubmenu({ offset });
		const row = rect(part('row'));
		const child = rect(part('child'));
		expect(Math.abs(child.top - row.top)).toBeLessThan(1);
		expect(Math.abs(child.left - row.right - offset)).toBeLessThan(1);
	});
});

describe('Menu: a submenu with no room at the sides', () => {
	it.each([
		['a panel as wide as its parent', ''],
		['a panel narrower than the row', 'position-narrow'],
		['a panel that ends in the middle of a row', 'position-short'],
		['a panel with a content box', 'position-content-box']
	])('goes under its row and cuts no row, with %s', async (_, className) => {
		await page.viewport(390, 700);
		await openSubmenu({ class: className });
		const row = rect(part('row'));
		const child = rect(part('child'));
		expect(part('child').dataset.placement).toBe('bottom');
		expect(Math.abs(child.top - row.bottom)).toBeLessThan(1);
		expect(child.left).toBeGreaterThanOrEqual(7);
		expect(child.right).toBeLessThanOrEqual(383);
		expect(cutRows()).toEqual([]);
	});

	it('goes above its row when there is no room under it', async () => {
		await page.viewport(390, 460);
		await openSubmenu({ triggerStyle: 'left: 100px; top: 180px', items: 6 });
		await expect.poll(() => part('child').dataset.placement).toBe('top');
		expect(Math.abs(rect(part('child')).bottom - rect(part('row')).top)).toBeLessThan(1);
		expect(cutRows()).toEqual([]);
	});

	it.each(['ltr', 'rtl'])('does the same at the second level (%s)', async (dir) => {
		document.documentElement.dir = dir;
		await page.viewport(390, 700);
		await openSubmenu({ nested: true });
		expect(part('child').dataset.placement).toBe('bottom');
		expect(cutRows()).toEqual([]);
		// Each level has the edges of its parent.
		const edges = (id: string) => [rect(part(id)).left, rect(part(id)).right].map(Math.round);
		expect(edges('child')).toEqual(edges('parent'));

		const [forward, back] =
			dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
		part('row-2').focus();
		press(forward);
		await expect.poll(() => part('child-2')?.dataset.placement).toBe('bottom');
		await expect.poll(() => part('child-2').contains(document.activeElement)).toBe(true);
		expect(Math.abs(rect(part('child-2')).top - rect(part('row-2')).bottom)).toBeLessThan(1);
		expect(cutRows('child', 'child-2')).toEqual([]);
		expect(edges('child-2')).toEqual(edges('parent'));
		// Each key goes back one level.
		press(back);
		await expect.poll(() => document.activeElement).toBe(part('row-2'));
		expect(part('row').getAttribute('aria-expanded')).toBe('true');
		press('Escape');
		await expect.poll(() => document.activeElement).toBe(part('row'));
		expect(part('parent').dataset.state).toBe('open');
	});

	it('stays at the side for an explicit placement', async () => {
		await page.viewport(390, 700);
		await openSubmenu({ placement: 'right-start' });
		expect(['left', 'right']).toContain(part('child').dataset.placement);
		expect(part('child').style.minWidth).toBe('');
	});

	it('goes to the side, with its own size, when the window gets the room', async () => {
		await page.viewport(390, 700);
		await openSubmenu({ class: 'position-narrow position-short' });
		expect(rect(part('child')).width).toBeGreaterThan(150);
		await page.viewport(900, 700);
		await expect.poll(() => part('child').dataset.placement).toBe('right');
		expect(rect(part('child')).width).toBe(110);
	});

	describe('with inline sizes of the consumer', () => {
		const style = 'min-width: 150px; min-height: 130px';
		const size = () => {
			const { width, height } = rect(part('child'));
			return [width, height].map(Math.round);
		};
		const inline = () => [part('child').style.minWidth, part('child').style.minHeight];

		it('keeps them at the side of the row', async () => {
			await page.viewport(900, 700);
			await openSubmenu({ style, class: 'position-narrow', items: 1 });
			expect(getComputedStyle(part('child')).position).toBe('fixed');
			expect(part('child').dataset.placement).toBe('right');
			expect(inline()).toEqual(['150px', '130px']);
			expect(size()).toEqual([150, 130]);
		});

		it('uses them as the lower limit under the row', async () => {
			await page.viewport(390, 700);
			await openSubmenu({ style: 'min-width: 220px; min-height: 130px', items: 1 });
			expect(part('child').dataset.placement).toBe('bottom');
			expect(size()[0]).toBe(220);
			expect(size()[1]).toBeGreaterThanOrEqual(130);
			expect(cutRows()).toEqual([]);
		});

		it('gives them back when the window gets the room, and at each open', async () => {
			await page.viewport(390, 700);
			await openSubmenu({ style, class: 'position-narrow', items: 1 });
			expect(part('child').dataset.placement).toBe('bottom');
			expect(size()[0]).toBe(180);
			for (const width of [900, 390, 900]) {
				await page.viewport(width, 700);
				const side = width === 900 ? 'right' : 'bottom';
				await expect.poll(() => part('child').dataset.placement).toBe(side);
				expect(size()[0]).toBe(width === 900 ? 150 : 180);
			}
			expect(inline()).toEqual(['150px', '130px']);
			press('Escape');
			await expect.poll(() => !!part('child')).toBe(false);
			part('row').click();
			await expect.poll(() => part('child')?.dataset.placement).toBe('right');
			expect(size()).toEqual([150, 130]);
			expect(inline()).toEqual(['150px', '130px']);
		});

		it.each([900, 390])('follows a change of them at %s px', async (width) => {
			await page.viewport(width, 700);
			const screen = await openSubmenu({ style, class: 'position-narrow', items: 1 });
			await screen.rerender({ style: 'min-width: 210px' });
			await expect.poll(() => size()[0]).toBe(210);
			const child = rect(part('child'));
			const row = rect(part('row'));
			if (width === 900) expect(Math.abs(child.left - row.right - 4)).toBeLessThan(1);
			else expect(Math.abs(child.top - row.bottom)).toBeLessThan(1);
			await page.viewport(900, 700);
			await expect.poll(() => part('child').dataset.placement).toBe('right');
			expect(inline()).toEqual(['210px', '']);
		});
	});

	it('stays over the keyboard of the screen, next to its row', async () => {
		await page.viewport(390, 700);
		await openSubmenu({ triggerStyle: 'left: 100px; top: 190px', class: 'position-short' });
		const before = rect(part('child')).bottom;
		expect(before).toBeGreaterThan(352);
		// A keyboard on the screen makes only the visual viewport smaller.
		const viewport = window.visualViewport!;
		Object.defineProperty(viewport, 'height', { value: 360, configurable: true });
		try {
			viewport.dispatchEvent(new Event('resize'));
			await expect.poll(() => rect(part('child')).bottom).toBeLessThanOrEqual(352);
			const child = rect(part('child'));
			const row = rect(part('row'));
			expect(Math.min(child.top, row.top)).toBeGreaterThanOrEqual(7);
			expect(row.bottom).toBeLessThanOrEqual(352);
			const side = part('child').dataset.placement;
			const distance = side === 'top' ? row.top - child.bottom : child.top - row.bottom;
			expect(Math.abs(distance)).toBeLessThan(1);
			expect(cutRows()).toEqual([]);
		} finally {
			Reflect.deleteProperty(viewport, 'height');
			viewport.dispatchEvent(new Event('resize'));
		}
		await expect.poll(() => rect(part('child')).bottom).toBe(before);
	});

	it('stays open when the pen that opened it with its hover taps the row', async () => {
		await page.viewport(390, 700);
		await render(SubmenuPositionTest);
		document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click();
		await expect.poll(() => !!part('row')).toBe(true);
		const init = { bubbles: true, pointerType: 'pen' };
		part('row').dispatchEvent(new PointerEvent('pointerenter', init));
		// The pen moves on the row: its first event alone can come from a pointer at rest.
		part('row').dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: 1 }));
		await expect.poll(() => part('row').getAttribute('aria-expanded')).toBe('true');
		part('row').dispatchEvent(new PointerEvent('pointerdown', init));
		part('row').dispatchEvent(new PointerEvent('click', init));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(part('row').getAttribute('aria-expanded')).toBe('true');
	});

	it('stays open when the finger that opened it holds the row before it goes up', async () => {
		await page.viewport(390, 700);
		await render(SubmenuPositionTest);
		document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click();
		await expect.poll(() => !!part('row')).toBe(true);
		const init = { bubbles: true, pointerType: 'touch' };
		part('row').dispatchEvent(new PointerEvent('pointerenter', init));
		part('row').dispatchEvent(new PointerEvent('pointerdown', init));
		await expect.poll(() => part('row').getAttribute('aria-expanded')).toBe('true');
		part('row').dispatchEvent(new PointerEvent('click', init));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(part('row').getAttribute('aria-expanded')).toBe('true');
	});

	it('closes with a second tap on its row, and keeps the parent open', async () => {
		await page.viewport(390, 700);
		const onOpenChange = vi.fn();
		await openSubmenu({ onOpenChange });
		tap(part('row'));
		await expect.poll(() => part('row').getAttribute('aria-expanded')).toBe('false');
		await expect.poll(() => document.activeElement).toBe(part('row'));
		expect(part('row').hasAttribute('data-focus-visible')).toBe(false);
		expect(part('parent').dataset.state).toBe('open');
		tap(part('row'));
		await expect.poll(() => part('row').getAttribute('aria-expanded')).toBe('true');
		expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false, true]);
	});

	it('stays open when the mouse that opened it clicks its row', async () => {
		await page.viewport(390, 700);
		await openSubmenu();
		const init = { bubbles: true, pointerType: 'mouse' };
		part('row').dispatchEvent(new PointerEvent('pointerdown', init));
		part('row').dispatchEvent(new PointerEvent('click', init));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(part('row').getAttribute('aria-expanded')).toBe('true');
	});

	it.each(['Escape', 'ArrowLeft'])('gives the focus back to its row with %s', async (key) => {
		await page.viewport(390, 700);
		await openSubmenu();
		await expect.poll(() => part('child').contains(document.activeElement)).toBe(true);
		press(key);
		await expect.poll(() => part('row').getAttribute('aria-expanded')).toBe('false');
		await expect.poll(() => document.activeElement).toBe(part('row'));
	});

	it('closes at once when the mouse goes to another row of the parent', async () => {
		await page.viewport(390, 700);
		await openSubmenu();
		const row = rect(part('row'));
		const other = part('parent').querySelector('[data-navigation-item]')!;
		const from = { clientX: row.left + 20, clientY: row.top + 5, bubbles: true };
		const to = { clientX: row.left + 60, clientY: row.top - 4, pointerType: 'mouse' };
		part('row').dispatchEvent(new PointerEvent('pointermove', from));
		other.dispatchEvent(new PointerEvent('pointerenter', to));
		await expect
			.poll(() => part('row').getAttribute('aria-expanded'), { timeout: 60 })
			.toBe('false');
	});
});

describe('Menu: from right to left', () => {
	const row = () => part('row');
	const isOpen = () => row().getAttribute('aria-expanded');

	/** The direction can come from the page, or from an element around the trigger only. */
	it.each([
		['the page', 'Menu.Trigger', { surface: false }],
		['an element', 'Menu.Trigger', { surface: false, dir: 'rtl' as const }],
		['the page', 'Menu.ContextTrigger', { surface: true }],
		['an element', 'Menu.ContextTrigger', { surface: true, dir: 'rtl' as const }]
	])('mirrors the arrow keys and the side: %s, %s', async (_, __, props) => {
		if (!('dir' in props)) document.documentElement.dir = 'rtl';
		await page.viewport(900, 700);
		await render(SubmenuPositionTest, { triggerStyle: 'left: 400px; top: 100px', ...props });
		if (props.surface) {
			part('surface').dispatchEvent(
				new MouseEvent('contextmenu', {
					bubbles: true,
					cancelable: true,
					clientX: 420,
					clientY: 110
				})
			);
		} else {
			document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click();
		}
		await expect.poll(() => part('parent')?.style.left).toMatch(/px$/);
		expect(getComputedStyle(part('parent')).direction).toBe('rtl');
		// A native context menu from right to left has its right edge at the pointer.
		if (props.surface) expect(Math.abs(rect(part('parent')).right - 420)).toBeLessThan(1);

		row().focus();
		press('ArrowRight');
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(isOpen()).toBe('false');
		press('ArrowLeft');
		await expect.poll(() => part('child')?.dataset.placement).toBe('left');
		expect(getComputedStyle(part('child')).direction).toBe('rtl');
		await expect.poll(() => part('child').contains(document.activeElement)).toBe(true);
		press('ArrowLeft');
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(isOpen()).toBe('true');
		press('ArrowRight');
		await expect.poll(isOpen).toBe('false');
		await expect.poll(() => document.activeElement).toBe(row());
		expect(part('parent').dataset.state).toBe('open');
	});

	it('gives no direction to a panel from left to right', async () => {
		await page.viewport(900, 700);
		await openSubmenu();
		// Polled: Svelte writes an empty `dir` at the mount, which gives no direction, and the next
		// update of the attributes removes it.
		await expect.poll(() => part('parent').hasAttribute('dir')).toBe(false);
		await expect.poll(() => part('child').hasAttribute('dir')).toBe(false);
	});
});
