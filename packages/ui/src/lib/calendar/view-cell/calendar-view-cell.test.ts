import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CalendarViewTest from '../root/calendar-view-test.svelte';

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const view = () => find('[data-testid="view"]').textContent;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const pointer = (type: string, init: PointerEventInit = {}) =>
	new PointerEvent(type, {
		bubbles: true,
		button: 0,
		pointerId: 1,
		pointerType: 'mouse',
		...init
	});

// The pointer stays where the test before this one left it.
beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

describe.each([
	['month', 'months', '[data-month="2026-03"]', '[data-month="2026-08"]', '[data-month="2026-05"]'],
	['year', 'years', '[data-year="2025"]', '[data-year="2027"]', '[data-year="2026"]']
] as const)('a cell of the %s grid', (_name, initialView, first, second, target) => {
	it('shows the press until the pointer goes up, anywhere', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', initialView });
		const cell = find(first);
		cell.dispatchEvent(pointer('pointerdown'));
		expect(cell.getAttribute('data-pressed')).toBe('true');
		window.dispatchEvent(pointer('pointerup'));
		expect(cell.hasAttribute('data-pressed')).toBe(false);
	});

	it('leaves an arrow with Alt or Command to the browser', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', initialView });
		const cell = find(target);
		cell.focus();
		const arrow = (init: KeyboardEventInit) =>
			new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, ...init });
		for (const event of [arrow({ altKey: true }), arrow({ metaKey: true })]) {
			cell.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
		}
		const plain = arrow({});
		cell.dispatchEvent(plain);
		expect(plain.defaultPrevented).toBe(true);
	});

	it('ends the press when the browser takes the finger for a scroll', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', initialView });
		const cell = find(first);
		cell.dispatchEvent(pointer('pointerdown', { pointerType: 'touch' }));
		expect(cell.getAttribute('data-pressed')).toBe('true');
		window.dispatchEvent(pointer('pointercancel', { pointerType: 'touch' }));
		expect(cell.hasAttribute('data-pressed')).toBe(false);
		expect(view()).toBe(initialView);
	});

	it('shows no press on a cell that the bounds exclude', async () => {
		await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			minValue: '2026-04-01',
			maxValue: '2026-06-20',
			initialView
		});
		const cell = initialView === 'months' ? find(first) : null;
		cell?.dispatchEvent(pointer('pointerdown'));
		expect(cell?.hasAttribute('data-pressed') ?? false).toBe(false);
	});

	it('has the hover of the mouse until a key, and again when the mouse moves', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', initialView });
		await userEvent.hover(find(first));
		await expect.poll(() => find(first).getAttribute('data-hovered')).toBe('true');
		find(target).focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.querySelectorAll('[data-hovered]')).toHaveLength(0);
		await userEvent.hover(find(second));
		await expect.poll(() => find(second).getAttribute('data-hovered')).toBe('true');
		expect(document.querySelectorAll('[data-hovered]')).toHaveLength(1);
	});

	it('has no hover from a finger', async () => {
		await render(CalendarViewTest, { defaultValue: '2026-05-10', initialView });
		const enter = new PointerEvent('pointerenter', { pointerType: 'touch' });
		find(first).dispatchEvent(enter);
		await wait(30);
		expect(find(first).hasAttribute('data-hovered')).toBe(false);
	});
});

describe('a key that stays down', () => {
	it('opens only the list of years, and picks nothing there', async () => {
		const values: unknown[] = [];
		await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			onChange: (value) => values.push(value)
		});
		find('[data-calendar-view-trigger]').focus();
		await userEvent.keyboard('{Enter>6/}');
		await wait(100);
		expect(view()).toBe('years');
		expect(document.activeElement).toBe(find('[data-year="2026"]'));
		expect(values).toEqual([]);
	});

	it.each(['{Enter>6/}', '{ >6/}'])('goes one view on with %s, and picks no day', async (keys) => {
		const values: unknown[] = [];
		await render(CalendarViewTest, {
			defaultValue: '2026-05-10',
			initialView: 'months',
			onChange: (value) => values.push(value)
		});
		find('[data-month="2026-05"]').focus();
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard(keys);
		await wait(100);
		expect(view()).toBe('days');
		expect(document.activeElement).toBe(find('[role="button"][data-date="2026-06-10"]'));
		expect(values).toEqual([]);
		await userEvent.keyboard('{Enter}');
		expect(values).toEqual(['2026-06-10']);
	});
});
