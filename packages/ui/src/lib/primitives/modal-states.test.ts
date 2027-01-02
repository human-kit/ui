import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import States from './modal-states-test.svelte';

/**
 * States of the selection controls inside every kind of container: axe, filtering by typing,
 * disabled / readonly / empty / long lists, controlled open, click outside, the focus that goes
 * back to the control, and stacks of three dialogs. The surfaces and the containers are the ones
 * of `modal-floating-matrix.test.ts`.
 */

type Kind = 'combobox' | 'multi-combobox' | 'select' | 'autocomplete';
type Container = 'none' | 'dialog' | 'dialogs-3' | 'popover-nonmodal';

const KINDS: Kind[] = ['combobox', 'multi-combobox', 'select', 'autocomplete'];
const CONTAINERS: Container[] = ['none', 'dialog', 'dialogs-3', 'popover-nonmodal'];
const FILTERABLE: Kind[] = ['combobox', 'multi-combobox', 'autocomplete'];

function query(selector: string): HTMLElement | null {
	return document.querySelector<HTMLElement>(selector);
}

function options(): HTMLElement[] {
	return [...document.querySelectorAll<HTMLElement>('[role="option"]')];
}

async function openContainer(container: Container): Promise<void> {
	if (container === 'none') return;
	await page.getByTestId('container-trigger').click();
	if (container === 'dialogs-3') {
		await expect.poll(() => query('[data-testid="level-1"]')).toBeTruthy();
		await page.getByTestId('open-2').click();
		await expect.poll(() => query('[data-testid="level-2"]')).toBeTruthy();
		await page.getByTestId('open-3').click();
	}
	await expect.poll(() => query('[data-testid="container"]')).toBeTruthy();
	if (container !== 'popover-nonmodal') {
		await expect.poll(() => document.querySelector('[inert]') !== null).toBe(true);
	}
}

/** Opens the surface the way a user does: a click, or typing for the list that is always there. */
async function openSurface(kind: Kind): Promise<void> {
	if (kind === 'autocomplete') {
		await page.getByTestId('floating-trigger').click();
		await userEvent.keyboard('a');
	} else {
		await page.getByTestId('floating-trigger').click();
	}
	await expect.poll(() => options().length, { timeout: 3000 }).toBeGreaterThan(0);
}

afterEach(() => {
	document.body.querySelectorAll('[inert]').forEach((element) => element.removeAttribute('inert'));
});

describe.each(KINDS)('%s', (kind) => {
	describe.each(CONTAINERS)('in %s', (container) => {
		it('has no axe violation with the list open', async () => {
			await render(States, { kind, container });
			await openContainer(container);
			await openSurface(kind);
			expect(await axeViolations()).toBe('');
		});

		it('has no inert or aria-hidden ancestor on its options', async () => {
			await render(States, { kind, container });
			await openContainer(container);
			await openSurface(kind);
			for (const option of options()) {
				expect(option.closest('[inert], [aria-hidden="true"]')).toBeNull();
			}
		});

		it('does not open when it is disabled', async () => {
			await render(States, { kind, container, disabled: true });
			await openContainer(container);
			const trigger = page.getByTestId('floating-trigger').element() as HTMLElement;
			if (kind === 'autocomplete') {
				// The list of an autocomplete is inline: the input is what the user cannot use.
				expect((trigger as HTMLInputElement).disabled).toBe(true);
				return;
			}
			trigger.click();
			await new Promise((resolve) => setTimeout(resolve, 250));
			expect(options()).toHaveLength(0);
		});

		it('shows an empty state and picks nothing when there are no options', async (ctx) => {
			if (kind === 'select' || kind === 'autocomplete') return ctx.skip();
			await render(States, { kind, container, empty: true });
			await openContainer(container);
			await page.getByTestId('floating-trigger').click();
			await expect.element(page.getByText('No countries found')).toBeVisible();
			// The empty text is itself a disabled option; no real option stays.
			expect(
				options().filter((option) => option.textContent?.trim() !== 'No countries found')
			).toHaveLength(0);
		});
	});

	describe('keeping the modal', () => {
		it.each(['dialog', 'dialogs-3'] as const)(
			'closes the list on a click outside and not the %s',
			async (container) => {
				await render(States, { kind, container });
				await openContainer(container);
				await openSurface(kind);
				// The title of the modal is outside the list and inside the modal.
				const title = [...document.querySelectorAll('h1, h2, h3, [data-dialog-title]')].find(
					(element) => /^(Container|Three)$/.test(element.textContent ?? '')
				) as HTMLElement | undefined;
				expect(title).toBeTruthy();
				await page.elementLocator(title!).click();
				if (kind !== 'autocomplete') {
					await expect.poll(() => options().length, { timeout: 3000 }).toBe(0);
				}
				expect(query('[data-testid="container"]')).toBeTruthy();
			}
		);

		it('closes only the top layer on Escape and gives the focus back to the control', async (ctx) => {
			if (kind === 'autocomplete') return ctx.skip();
			await render(States, { kind, container: 'dialog' });
			await openContainer('dialog');
			await openSurface(kind);
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => options().length, { timeout: 3000 }).toBe(0);
			expect(query('[data-testid="container"]')).toBeTruthy();
			const active = document.activeElement as HTMLElement;
			expect(active.closest('[data-testid="container"]'), 'focus left the modal').toBeTruthy();
			expect(
				active === page.getByTestId('floating-trigger').element() ||
					active.getAttribute('role') === 'combobox',
				'focus is on the control'
			).toBe(true);
		});
	});
});

describe.each(FILTERABLE)('%s: typing to filter', (kind) => {
	it.each(['dialog', 'dialogs-3', 'none'] as const)(
		'narrows the options in %s',
		async (container) => {
			await render(States, { kind, container, count: 5 });
			await openContainer(container);
			await openSurface(kind);
			const input = (
				kind === 'autocomplete' ? page.getByTestId('floating-trigger') : page.getByRole('combobox')
			).element() as HTMLInputElement;
			input.focus();
			await userEvent.keyboard('{Control>}a{/Control}{Backspace}Chi');
			await expect
				.poll(() => options().map((option) => option.textContent?.trim()), { timeout: 3000 })
				.toEqual(['Chile']);
			await page.elementLocator(options()[0]).click();
			await expect.poll(() => page.getByTestId('picked').element().textContent).toBe('3');
		}
	);

	it('keeps no option when nothing matches', async (ctx) => {
		if (kind === 'autocomplete') return ctx.skip();
		await render(States, { kind, container: 'dialog', count: 5 });
		await openContainer('dialog');
		await openSurface(kind);
		(page.getByRole('combobox').element() as HTMLInputElement).focus();
		await userEvent.keyboard('zzzz');
		// Either the list shows its empty text or it closes: no real option stays.
		await expect
			.poll(
				() =>
					options().filter((option) => option.textContent?.trim() !== 'No countries found').length
			)
			.toBe(0);
	});
});

describe('readonly', () => {
	it.each(['combobox', 'select'] as const)(
		'%s does not change its value inside a dialog',
		async (kind) => {
			await render(States, { kind, container: 'dialog', readonly: true });
			await openContainer('dialog');
			(page.getByTestId('floating-trigger').element() as HTMLElement).click();
			await new Promise((resolve) => setTimeout(resolve, 250));
			for (const option of options()) option.click();
			expect(page.getByTestId('picked').element().textContent).toBe('');
		}
	);
});

describe('controlled open', () => {
	it.each(['combobox', 'select'] as const)(
		'%s reports open and close to its owner in a dialog',
		async (kind) => {
			await render(States, { kind, container: 'dialog', controlledOpen: true });
			await openContainer('dialog');
			await page.getByTestId('floating-trigger').click();
			await expect.poll(() => page.getByTestId('open').element().textContent).toBe('true');
			await expect.poll(() => options().length).toBeGreaterThan(0);
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => page.getByTestId('open').element().textContent).toBe('false');
			await expect.poll(() => options().length).toBe(0);
		}
	);
});

describe('long lists', () => {
	it.each(['dialog', 'dialogs-3'] as const)(
		'combobox renders a window and scrolls to the end in %s',
		async (container) => {
			await render(States, { kind: 'combobox', container, count: 500 });
			await openContainer(container);
			await page.getByTestId('floating-trigger').click();
			await expect.poll(() => options().length).toBeGreaterThan(0);
			expect(options().length).toBeLessThan(100);

			const listbox = query('[role="listbox"]')!;
			listbox.scrollTop = listbox.scrollHeight;
			await expect
				.poll(() => options().some((option) => option.textContent?.includes('Country 0499')), {
					timeout: 3000
				})
				.toBe(true);
			const last = options().find((option) => option.textContent?.includes('Country 0499'))!;
			expect(last.closest('[inert], [aria-hidden="true"]')).toBeNull();
			// Not a pointer click: the row of a virtual list can sit under the edge of the scroller.
			last.click();
			await expect.poll(() => page.getByTestId('picked').element().textContent).toBe('499');
		}
	);
});

describe('stacks of three dialogs', () => {
	it.each(KINDS)('%s: only the top dialog and its list are reachable', async (kind) => {
		await render(States, { kind, container: 'dialogs-3' });
		await openContainer('dialogs-3');
		await openSurface(kind);
		expect(query('[data-testid="container"]')!.closest('[inert]')).toBeNull();
		expect(query('[data-testid="level-1"]')!.closest('[inert]')).not.toBeNull();
		expect(query('[data-testid="level-2"]')!.closest('[inert]')).not.toBeNull();
		for (const option of options()) {
			expect(option.closest('[inert], [aria-hidden="true"]')).toBeNull();
		}
	});

	it('Escape closes the list, then the top dialog, and keeps the ones below', async () => {
		await render(States, { kind: 'select', container: 'dialogs-3' });
		await openContainer('dialogs-3');
		await openSurface('select');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => options().length).toBe(0);
		expect(query('[data-testid="container"]')).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => query('[data-testid="container"]')).toBeNull();
		expect(query('[data-testid="level-2"]')).toBeTruthy();
		expect(query('[data-testid="level-1"]')).toBeTruthy();
	});
});
