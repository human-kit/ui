import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import PaginationSpreadTest from './pagination-spread-test.svelte';
import PaginationTest from './pagination-test.svelte';

const text = (id: string) => page.getByTestId(id).element().textContent?.trim();
const row = () =>
	[...document.querySelectorAll('[data-pagination-item]')].map((item) => item.textContent?.trim());
const current = () => document.querySelector('[aria-current="page"]')?.textContent?.trim();
const control = (name: string, role: 'button' | 'link' = 'button') =>
	page.getByRole(role, { name, exact: true });
const off = (name: string, role: 'button' | 'link' = 'button') =>
	control(name, role).element().getAttribute('aria-disabled') === 'true';

afterEach(() => vi.restoreAllMocks());

describe('Pagination', () => {
	it('is a navigation landmark with named controls', async () => {
		const screen = await render(PaginationTest, { count: 20, defaultPage: 10 });
		expect(page.getByRole('navigation', { name: 'Pagination' }).element()).toBeTruthy();
		expect(row()).toEqual(['1', '…', '9', '10', '11', '…', '20']);
		expect(control('Page 10').element().getAttribute('aria-current')).toBe('page');
		expect(text('status')).toBe('Page 10 of 20');
		expect(await axeViolations(screen.container)).toBe('');
	});

	it('keeps the number of places on each page', async () => {
		const props = $state({ count: 20, page: 1 });
		await render(PaginationTest, props);
		for (let next = 1; next <= 20; next++) {
			props.page = next;
			flushSync();
			expect(row()).toHaveLength(7);
			expect(current()).toBe(String(next));
		}
	});

	it.each([
		['no value', {}],
		['values with no binding', { page: 1, pageSize: 10 }]
	])('keeps the page and its size when a spread changes, from %s', async (_name, given) => {
		const { rerender } = await render(PaginationSpreadTest, { total: 200, ...given, 'data-n': 1 });
		await userEvent.click(page.getByTestId('size'));
		await userEvent.click(control('Next page'));
		expect(text('state')).toBe('2 of 20');
		await rerender({ 'data-n': 2 });
		expect(text('state')).toBe('2 of 20');
		await rerender({ page: 5 });
		expect(text('state')).toBe('5 of 20');
	});

	it('goes to a page, and to the ones next to it', async () => {
		const onPageChange = vi.fn();
		const props = $state({ count: 20, page: 1, onPageChange });
		await render(PaginationTest, props);
		await userEvent.click(control('Page 4'));
		expect(props.page).toBe(4);
		await userEvent.click(control('Next page'));
		await userEvent.click(control('Previous page'));
		await userEvent.click(control('Last page'));
		await userEvent.click(control('First page'));
		expect(onPageChange.mock.calls.flat()).toEqual([4, 5, 4, 20, 1]);
		await userEvent.click(control('Page 1'));
		expect(onPageChange).toHaveBeenCalledTimes(5);
	});

	it('keeps the focus on the page that the user pressed while the row changes', async () => {
		await render(PaginationTest, { count: 20 });
		(control('Page 5').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(row()).toEqual(['1', '…', '4', '5', '6', '…', '20']);
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Page 5');
		(control('Page 6').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Page 6');
		(control('Page 5').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Page 5');
		(control('Page 1').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Page 1');
	});

	it('keeps the arrow and its focus at an end', async () => {
		await render(PaginationTest, { count: 3, defaultPage: 2 });
		(control('Next page').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(current()).toBe('3');
		expect(off('Next page')).toBe(true);
		expect(off('Last page')).toBe(true);
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Next page');
		await userEvent.keyboard('{Enter}');
		expect(current()).toBe('3');
		expect((control('Next page').element() as HTMLElement).tabIndex).toBe(-1);
	});

	it('is links with a real address when you give `href`', async () => {
		const onPageChange = vi.fn();
		const screen = await render(PaginationTest, {
			count: 20,
			page: 1,
			href: (n: number) => `#page-${n}`,
			onPageChange
		});
		expect(control('Page 3', 'link').element().getAttribute('href')).toBe('#page-3');
		expect(control('Next page', 'link').element().getAttribute('rel')).toBe('next');
		expect(control('Previous page', 'link').element().hasAttribute('href')).toBe(false);
		expect(off('Previous page', 'link')).toBe(true);
		expect(await axeViolations(screen.container)).toBe('');
		await userEvent.click(control('Page 3', 'link'));
		expect(location.hash).toBe('#page-3');
		// The page comes from the address, thus the component does not write it.
		expect(onPageChange).not.toHaveBeenCalled();
		history.replaceState(null, '', location.pathname + location.search);
	});

	it.each(['button', 'link'] as const)('shows the press of a finger on a %s', async (role) => {
		await render(PaginationTest, {
			count: 20,
			href: role === 'link' ? (n) => `#page-${n}` : undefined
		});
		const touch = (type: string, target: EventTarget) =>
			target.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', button: 0 })
			);
		for (const name of ['Page 3', 'Next page', 'Previous page']) {
			const element = control(name, role).element();
			touch('pointerdown', element);
			flushSync();
			expect(element.hasAttribute('data-pressed')).toBe(!off(name, role));
			// A long press on a link opens the menu of the browser: nothing stops it.
			if (role === 'link') expect(element.hasAttribute('data-touch-press')).toBe(false);
			touch('pointerup', window);
			flushSync();
			expect(element.hasAttribute('data-pressed')).toBe(false);
		}
	});

	it('has only the arrows when nobody knows the total', async () => {
		const screen = await render(PaginationTest, { hasNext: true });
		expect(page.getByTestId('list').query()).toBeNull();
		expect(text('status')).toBe('Page 1');
		expect(off('Previous page')).toBe(true);
		expect(off('Last page')).toBe(true);
		await userEvent.click(control('Next page'));
		expect(text('status')).toBe('Page 2');
		await screen.rerender({ hasNext: false });
		expect(off('Next page')).toBe(true);
	});

	it('counts the items, and keeps the first one in view when the page size changes', async () => {
		const props = $state({ total: 97, pageSize: 10, page: 6 });
		await render(PaginationTest, props);
		expect(text('status')).toBe('Page 6 of 10');
		expect(text('range')).toBe('51-60');
		await userEvent.click(page.getByTestId('size'));
		expect(props).toMatchObject({ pageSize: 25, page: 3 });
		expect(text('range')).toBe('51-75');
		props.page = 4;
		flushSync();
		expect(text('range')).toBe('76-97');
	});

	it('follows a list that becomes shorter, and waits for one that is empty', async () => {
		const props = $state({ total: 97, pageSize: 10, page: 9 });
		await render(PaginationTest, props);
		props.total = 0;
		flushSync();
		expect(props.page).toBe(9);
		expect(text('range')).toBe('0-0');
		expect(text('status')).toBe('Page 1 of 1');
		props.total = 35;
		flushSync();
		expect(props.page).toBe(4);
	});

	it('is disabled as a whole', async () => {
		const onPageChange = vi.fn();
		await render(PaginationTest, { count: 20, disabled: true, onPageChange });
		expect(page.getByTestId('root').element().hasAttribute('data-disabled')).toBe(true);
		(control('Page 3').element() as HTMLElement).click();
		(control('Next page').element() as HTMLElement).click();
		expect(onPageChange).not.toHaveBeenCalled();
	});

	it('draws the row on its own, in the language and the digits of the page', async () => {
		const screen = await render(PaginationTest, { count: 3, locale: 'es-CO', plain: true });
		expect(page.getByRole('navigation', { name: 'Paginación' }).element()).toBeTruthy();
		expect(control('Página 2').element().textContent?.trim()).toBe('2');
		expect(text('status')).toBe('Página 1 de 3');
		await screen.rerender({ locale: 'ar-EG' });
		expect(row()[1]).toBe('٢');
	});

	it('hydrates with no warning', { timeout: 30_000 }, async () => {
		const target = document.createElement('div');
		const props = { count: 20, defaultPage: 5 };
		target.innerHTML = await commands.renderOnServer(
			'src/lib/pagination/root/pagination-test.svelte',
			props
		);
		document.body.append(target);
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(PaginationTest, { target, props });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		await userEvent.click(control('Page 6'));
		expect(current()).toBe('6');
		await unmount(app);
		target.remove();
	});
});
