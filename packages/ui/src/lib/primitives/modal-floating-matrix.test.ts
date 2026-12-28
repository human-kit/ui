import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import Matrix from './modal-floating-matrix-test.svelte';

/**
 * Every floating surface (listbox, menu, calendar, ...) opened from inside every modal container.
 *
 * A modal marks everything outside itself `inert` + `aria-hidden` (`ariaHideOutside`). A surface
 * that a control inside the modal opens is portalled to `<body>`, thus OUTSIDE the modal element,
 * and must stay out of that hide: it is stacked above the modal. The exemption used to key on
 * `role="dialog"`, so a popover with `role="presentation"` (ComboBox, Select) came out inert and
 * its options could not be chosen. These tests use real pointer clicks, which an inert element
 * does not receive; a synthetic `element.click()` would pass anyway.
 */

type Floating = ComponentFloating;
type ComponentFloating =
	| 'combobox'
	| 'multi-combobox'
	| 'select'
	| 'menu'
	| 'menu-checkable'
	| 'navigation-menu'
	| 'popover'
	| 'bare-popover'
	| 'bare-portal'
	| 'tooltip'
	| 'datepicker'
	| 'daterangepicker'
	| 'timepicker'
	| 'mention'
	| 'grid-menu'
	| 'grid-filter';
type Container = 'dialog' | 'alertdialog' | 'drawer' | 'nested-dialog' | 'modal-popover';

const FLOATING: Floating[] = [
	'combobox',
	'multi-combobox',
	'select',
	'menu',
	'menu-checkable',
	'navigation-menu',
	'popover',
	'bare-popover',
	'bare-portal',
	'tooltip',
	'datepicker',
	'daterangepicker',
	'timepicker',
	'mention',
	'grid-menu',
	'grid-filter'
];
const CONTAINERS: Container[] = [
	'dialog',
	'alertdialog',
	'drawer',
	'nested-dialog',
	'modal-popover'
];

/** The surface itself and what the test clicks in it. */
const MODAL_FLOATING: Floating[] = ['datepicker', 'daterangepicker', 'timepicker'];

const SURFACE: Record<Floating, { surface: string; pick?: string; picked?: string }> = {
	combobox: { surface: '[role="listbox"]', pick: '[role="option"]:nth-of-type(2)', picked: 'br' },
	'multi-combobox': {
		surface: '[role="listbox"]',
		pick: '[role="option"]:nth-of-type(2)',
		picked: 'br'
	},
	select: { surface: '[role="listbox"]', pick: '[role="option"]:nth-of-type(2)', picked: 'br' },
	menu: { surface: '[role="menu"]', pick: '[role="menuitem"]', picked: 'edit' },
	'menu-checkable': {
		surface: '[role="menu"]',
		pick: '[role="menuitemcheckbox"]',
		picked: 'grid:true'
	},
	'navigation-menu': {
		// The closed panel stays in the page, thus the state tells which one is open.
		surface: '[data-navigation-menu-content][data-state="open"]',
		pick: '[data-navigation-menu-content][data-state="open"] a',
		picked: 'navigation-link'
	},
	popover: {
		surface: '[aria-label="Details"]',
		pick: '[aria-label="Details"] button',
		picked: 'popover-button'
	},
	'bare-popover': {
		surface: '[role="presentation"] button',
		pick: '[role="presentation"] button',
		picked: 'bare-popover'
	},
	'bare-portal': {
		// No pick: a plain element is outside for the dismiss logic of the modal, which is not
		// what this case checks.
		surface: '[aria-label="Bare portal"]'
	},
	tooltip: { surface: '[role="tooltip"]' },
	datepicker: {
		surface: '[aria-label="Calendar"]',
		pick: '[data-date="2026-02-15"] [role="button"]',
		picked: '2026-02-15'
	},
	daterangepicker: {
		surface: '[aria-label="Calendar"]',
		pick: '[data-date="2026-02-20"] [role="button"]'
	},
	// The wheel columns scroll under the pointer, so the time picker is picked by keyboard below.
	timepicker: { surface: '[aria-label="Time picker"]' },
	mention: { surface: '[role="listbox"]', pick: '[role="option"]:nth-of-type(2)', picked: 'br' },
	// The grid opens these from a header that it draws itself, thus there is no trigger with a test id.
	'grid-menu': { surface: '[role="menu"]', pick: '[role="menuitem"]', picked: 'grid-menu' },
	'grid-filter': {
		surface: '.hkg-panel[data-grid-filter]',
		pick: '.hkg-panel[data-grid-filter] [role="option"]',
		picked: 'grid-filter'
	}
};

function isInert(element: Element): boolean {
	return element.closest('[inert], [aria-hidden="true"]') !== null;
}

function query(selector: string): HTMLElement | null {
	return document.querySelector<HTMLElement>(selector);
}

async function openContainer(container: Container): Promise<void> {
	await page.getByTestId('container-trigger').click();
	if (container === 'nested-dialog') {
		await expect.poll(() => query('[data-testid="outer-container"]')).toBeTruthy();
		await page.getByTestId('inner-trigger').click();
	}
	await expect.poll(() => query('[data-testid="container"]')).toBeTruthy();
	// `ariaHideOutside` runs in a frame: wait until it is in place, so the test cannot pass by
	// looking before the hide. The outer dialog hides the page too: look at what the inner one hides.
	const hidden = container === 'nested-dialog' ? 'outer-container' : 'container-trigger';
	await expect
		.poll(() => query(`[data-testid="${hidden}"]`)?.closest('[inert]') != null, { timeout: 3000 })
		.toBe(true);
}

async function openFloating(floating: Floating): Promise<void> {
	const trigger = page.getByTestId('floating-trigger');
	if (floating === 'tooltip') {
		await trigger.hover();
	} else if (floating === 'mention') {
		// The field opens the suggestions when the user types a trigger.
		await trigger.click();
		await userEvent.keyboard('@');
	} else if (floating === 'grid-menu' || floating === 'grid-filter') {
		await page.getByRole('columnheader', { name: 'Name' }).getByRole('button').click();
	} else {
		await trigger.click();
	}
	await expect.poll(() => query(SURFACE[floating].surface), { timeout: 3000 }).toBeTruthy();
}

afterEach(() => {
	// Portalled surfaces outlive the render when a test fails half way.
	document.body.querySelectorAll('[inert]').forEach((element) => element.removeAttribute('inert'));
});

describe.each(CONTAINERS)('floating surfaces inside a %s', (container) => {
	describe.each(FLOATING)('%s', (floating) => {
		it('opens in a surface that is neither inert nor aria-hidden', async () => {
			render(Matrix, { floating, container });
			await openContainer(container);
			await openFloating(floating);

			const surface = query(SURFACE[floating].surface)!;
			expect(isInert(surface), 'surface or ancestor is inert / aria-hidden').toBe(false);
			// A modal floating surface (the pickers) hides the container under it by design; the
			// others sit beside it and must not hide it.
			if (!MODAL_FLOATING.includes(floating)) {
				expect(isInert(query('[data-testid="container"]')!)).toBe(false);
			}
		});

		it('lets the user pick with the pointer', async (ctx) => {
			const { pick, picked } = SURFACE[floating];
			if (!pick) return ctx.skip();
			render(Matrix, { floating, container });
			await openContainer(container);
			await openFloating(floating);

			await expect.poll(() => query(pick), { timeout: 3000 }).toBeTruthy();
			await page.elementLocator(query(pick)!).click();
			if (floating === 'daterangepicker') {
				// A range needs its second end.
				await page.elementLocator(query('[data-date="2026-02-22"] [role="button"]')!).click();
			}

			if (picked) {
				await expect.element(page.getByTestId('picked')).toHaveTextContent(picked);
			} else {
				await expect
					.poll(() => page.getByTestId('picked').element().textContent)
					.toBe('2026-02-20/2026-02-22');
			}
			// Choosing inside a floating surface never closes the modal under it.
			expect(query('[data-testid="container"]')).toBeTruthy();
		});

		it('closes on Escape and leaves the modal open', async (ctx) => {
			// A bare Portal has no dismiss logic of its own.
			if (floating === 'bare-portal') return ctx.skip();
			render(Matrix, { floating, container });
			await openContainer(container);
			await openFloating(floating);
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => query(SURFACE[floating].surface), { timeout: 3000 }).toBeNull();
			expect(query('[data-testid="container"]'), 'Escape closed the modal too').toBeTruthy();
		});
	});
});

describe('keyboard inside a modal', () => {
	it.each([
		['combobox', 'dialog'],
		['select', 'dialog'],
		['combobox', 'drawer'],
		['select', 'drawer']
	] as const)('%s picks with the keyboard in a %s', async (floating, container) => {
		render(Matrix, { floating, container });
		await openContainer(container);
		(floating === 'select' ? page.getByTestId('floating-trigger') : page.getByRole('combobox'))
			.element()
			.focus();
		await userEvent.keyboard(floating === 'select' ? '{Enter}' : '{ArrowDown}');
		await expect.poll(() => query('[role="listbox"]'), { timeout: 3000 }).toBeTruthy();
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => page.getByTestId('picked').element().textContent).not.toBe('');
		expect(query('[data-testid="container"]')).toBeTruthy();
	});
});

describe('a surface that opens in the same frame as its modal', () => {
	/** Lets the updates reach the page, without a frame in between. */
	async function settle() {
		for (let turn = 0; turn < 20; turn++) {
			flushSync();
			await Promise.resolve();
		}
	}

	it.each([
		['menu', '[role="menu"]'],
		['select', '[role="listbox"]']
	] as const)('keeps the focus in a %s', async (floating, surface) => {
		render(Matrix, { floating, container: 'dialog' });
		// The dialog sets its first focus in the next frame: all this comes before it.
		query('[data-testid="container-trigger"]')!.click();
		await settle();
		const trigger = query('[data-testid="floating-trigger"]')!;
		trigger.focus();
		const init = { key: 'ArrowDown', bubbles: true, cancelable: true };
		trigger.dispatchEvent(new KeyboardEvent('keydown', init));
		await expect.poll(() => query(surface)?.contains(document.activeElement)).toBe(true);
		for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
		expect(query(surface)?.contains(document.activeElement)).toBe(true);
	});
});

describe('checkable menu items inside a modal', () => {
	it.each(CONTAINERS)('checks a radio item with the keyboard in a %s', async (container) => {
		render(Matrix, { floating: 'menu-checkable', container });
		await openContainer(container);
		page.getByTestId('floating-trigger').element().focus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(() => query('[role="menu"]'), { timeout: 3000 }).toBeTruthy();
		// The focus is on the last item, Date.
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByTestId('picked')).toHaveTextContent('date');
		// A radio item closes the menu, and only the menu.
		await expect.poll(() => query('[role="menu"][data-state="open"]')).toBeNull();
		expect(query('[data-testid="container"]')).toBeTruthy();
	});
});

describe('time picker inside a modal', () => {
	it.each(CONTAINERS)('changes the hour with the keyboard in a %s', async (container) => {
		render(Matrix, { floating: 'timepicker', container });
		await openContainer(container);
		await openFloating('timepicker');
		// The hour segment of the input is a spinbutton too: wait for the focus on the hour wheel.
		await expect
			.poll(() =>
				document.activeElement
					?.querySelector(':scope > [data-wheel-item]')
					?.getAttribute('data-type')
			)
			.toBe('hour');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => page.getByTestId('picked').element().textContent).toBe('15:30');
		expect(query('[data-testid="container"]')).toBeTruthy();
	});
});

describe('regression e99a567: ComboBox popover has role=presentation', () => {
	it('is exempt from the modal hide although it is not a dialog', async () => {
		render(Matrix, { floating: 'combobox', container: 'dialog' });
		await openContainer('dialog');
		await openFloating('combobox');

		const panel = query('[data-combobox-popover]')!;
		// The accessible name fix must stay: no unnamed dialog around the listbox.
		expect(panel.getAttribute('role')).toBe('presentation');
		expect(panel.closest('[inert]')).toBeNull();
		expect(panel.closest('[aria-hidden="true"]')).toBeNull();
		await expect.element(page.getByRole('option', { name: 'Brazil' })).toBeVisible();
		await page.getByRole('option', { name: 'Brazil' }).click();
		await expect.element(page.getByTestId('picked')).toHaveTextContent('br');
	});

	it('Select.Popover (also role=presentation) is exempt too', async () => {
		render(Matrix, { floating: 'select', container: 'dialog' });
		await openContainer('dialog');
		await openFloating('select');
		const panel = query('[data-select-popover]')!;
		expect(panel.getAttribute('role')).toBe('presentation');
		expect(panel.closest('[inert]')).toBeNull();
	});

	it('a popover the app gives a custom role is exempt too', async () => {
		// The exemption must not depend on the role at all.
		render(Matrix, { floating: 'popover', container: 'dialog' });
		await openContainer('dialog');
		await openFloating('popover');
		const panel = query('[aria-label="Details"]')!;
		panel.setAttribute('role', 'presentation');
		expect(panel.closest('[inert]')).toBeNull();
	});
});
