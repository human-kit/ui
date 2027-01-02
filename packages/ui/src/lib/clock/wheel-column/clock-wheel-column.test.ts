import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ClockRootTest from './clock-wheel-column-test.svelte';
import ClockWheelColumnBindableTest from './clock-wheel-column-bindable-test.svelte';
import ClockWheelColumnCustomSnippetTest from './clock-wheel-column-custom-snippet-test.svelte';
import ClockWheelColumnDefaultHeightTest from './clock-wheel-column-default-height-test.svelte';
import ClockWheelColumnUntaggedSnippetTest from './clock-wheel-column-untagged-snippet-test.svelte';

function getClockColumns(): HTMLElement[] {
	const clock = document.querySelector<HTMLElement>('[data-clock="true"]');
	if (!clock) return [];
	return Array.from(clock.querySelectorAll<HTMLElement>('[role="spinbutton"]'));
}

describe('Clock.WheelColumn', () => {
	it('renders spinbutton columns', async () => {
		await render(ClockRootTest);

		const spinbuttons = getClockColumns();
		expect(spinbuttons.length).toBe(2);
	});

	it('applies default h-55 when no explicit height class is provided', async () => {
		await render(ClockWheelColumnDefaultHeightTest);

		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();
		expect(firstColumn?.className).toContain('h-55');
	});

	it('preserves explicit height class without adding default height', async () => {
		await render(ClockWheelColumnCustomSnippetTest);

		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();
		expect(firstColumn?.className).toContain('h-44');
		expect(firstColumn?.className).not.toContain('h-55');
	});

	it('keeps a scroll that reaches the end of a wheel from moving the page behind it', async () => {
		// A build of an engine without the property has no chain to cut.
		if (!CSS.supports('overscroll-behavior-y', 'contain')) return;
		await render(ClockRootTest);

		// A finger or a wheel that flicks past the first or the last value must not chain to the
		// page: the page would then jump while the user spins the wheel.
		for (const column of getClockColumns()) {
			expect(getComputedStyle(column).overscrollBehaviorY).toBe('contain');
		}
	});

	it('exposes aria values for selected option', async () => {
		await render(ClockRootTest);

		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();
		expect(firstColumn?.getAttribute('aria-valuenow')).toBeTruthy();
		expect(firstColumn?.getAttribute('aria-valuetext')).toBeTruthy();
	});

	it('moves focus across columns with ArrowRight and ArrowLeft', async () => {
		await render(ClockRootTest);

		const columns = getClockColumns();
		expect(columns.length).toBe(2);

		const hourColumn = columns[0];
		const minuteColumn = columns[1];

		hourColumn.focus();
		hourColumn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

		await expect.poll(() => document.activeElement).toBe(minuteColumn);

		minuteColumn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
		await expect.poll(() => document.activeElement).toBe(hourColumn);
	});

	it('leaves an arrow with Alt or Command to the browser', async () => {
		await render(ClockRootTest);
		const column = getClockColumns()[1];
		column.focus();
		const arrow = (init: KeyboardEventInit) =>
			new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, ...init });
		for (const event of [arrow({ altKey: true }), arrow({ metaKey: true })]) {
			column.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
		}
		const plain = arrow({});
		column.dispatchEvent(plain);
		expect(plain.defaultPrevented).toBe(true);
	});

	it('renders top and bottom spacers', async () => {
		await render(ClockRootTest);

		const firstColumn = getClockColumns().at(0);
		const topSpacer = firstColumn?.querySelector('[data-wheel-spacer="top"]');
		const bottomSpacer = firstColumn?.querySelector('[data-wheel-spacer="bottom"]');

		expect(topSpacer).toBeTruthy();
		expect(bottomSpacer).toBeTruthy();
	});

	it('updates value with ArrowDown keyboard navigation', async () => {
		await render(ClockRootTest);
		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();

		firstColumn?.focus();
		firstColumn?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

		await expect
			.poll(() => document.querySelector('[data-testid="clock-value"]')?.textContent)
			.toBe('15:30');
	});

	it('sets focus data attributes on keyboard focus', async () => {
		await render(ClockRootTest);
		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();

		firstColumn?.focus();
		firstColumn?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

		await expect.poll(() => firstColumn?.getAttribute('data-focus-within')).toBe('true');
		await expect.poll(() => firstColumn?.getAttribute('data-focus-visible')).toBe('true');
	});

	it('marks out-of-range options as disabled with min/max', async () => {
		await render(ClockRootTest, {
			defaultValue: '09:30',
			minValue: '09:00',
			maxValue: '17:00'
		});

		const firstColumn = getClockColumns().at(0);
		const disabledItems =
			firstColumn?.querySelectorAll('[data-wheel-item][data-disabled="true"]') ?? [];
		expect(disabledItems.length).toBeGreaterThan(0);
	});

	it('does not snap when clicking a disabled option', async () => {
		await render(ClockRootTest, {
			defaultValue: '09:30',
			minValue: '09:00',
			maxValue: '17:00'
		});

		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();

		await expect.poll(() => firstColumn?.scrollTop ?? 0).toBeGreaterThanOrEqual(0);
		const initialScrollTop = firstColumn?.scrollTop ?? 0;

		const disabledHour = firstColumn?.querySelector<HTMLElement>(
			'[data-wheel-item][data-value="8"][data-disabled="true"]'
		);
		expect(disabledHour).toBeTruthy();
		disabledHour?.click();

		await expect
			.poll(() => Math.abs((firstColumn?.scrollTop ?? 0) - initialScrollTop) < 1)
			.toBe(true);
	});

	it('syncs wheel position when value changes externally', async () => {
		await render(ClockWheelColumnBindableTest);
		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();

		const setValueButton = document.querySelector<HTMLElement>('[data-testid="set-value-16-45"]');
		expect(setValueButton).toBeTruthy();
		setValueButton?.click();

		await expect.poll(() => firstColumn?.getAttribute('aria-valuetext')).toBe('16');
		await expect
			.poll(() => document.querySelector('[data-testid="bind-value"]')?.textContent)
			.toBe('16:45');
	});

	it('supports custom snippet items without data-wheel-item attribute', async () => {
		await render(ClockWheelColumnUntaggedSnippetTest);

		const firstColumn = getClockColumns().at(0);
		expect(firstColumn).toBeTruthy();

		firstColumn?.focus();
		firstColumn?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

		await expect
			.poll(() => document.querySelector('[data-testid="clock-value"]')?.textContent)
			.toBe('15:30');
	});

	// The modality can change while the element already holds focus, and no focus event fires
	// to report it. A key that the component ignores must bring the ring back, the same as in
	// React Aria and Base UI.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		await render(ClockRootTest);
		const column = getClockColumns()[0]!;

		await userEvent.click(column);
		await expect.poll(() => document.activeElement).toBe(column);
		expect(column.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{F9}');
		await expect.poll(() => column.getAttribute('data-focus-visible')).toBe('true');
	});

	describe('a key while the wheel scrolls', () => {
		const value = () => document.querySelector('[data-testid="clock-value"]')?.textContent;
		/** A wheel of 177 px with items of 32 px, at rest on its value. */
		const restingWheel = async () => {
			await render(ClockRootTest);
			const column = getClockColumns()[0]!;
			column.style.height = '176px';
			for (const item of column.querySelectorAll<HTMLElement>('[data-wheel-item]')) {
				item.style.height = '32px';
			}
			await new Promise((resolve) => setTimeout(resolve, 200));
			column.style.height = '177px';
			await new Promise((resolve) => setTimeout(resolve, 200));
			column.querySelector<HTMLElement>('[data-selected]')!.click();
			await new Promise((resolve) => setTimeout(resolve, 800));
			column.focus();
			return column;
		};

		// Safari ends the scroll that the next key interrupts, with the wheel between two values.
		it('keeps the value of the key when the scroll of an earlier key ends', async () => {
			const column = await restingWheel();
			const press = () =>
				column.dispatchEvent(
					new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })
				);
			press();
			press();
			column.dispatchEvent(new Event('scrollend'));
			press();
			column.dispatchEvent(new Event('scrollend'));
			await new Promise((resolve) => setTimeout(resolve, 900));
			expect(value()).toBe('11:30');
		});

		it('counts each of three quick keys', async () => {
			const column = await restingWheel();
			await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
			await new Promise((resolve) => setTimeout(resolve, 900));
			expect(value()).toBe('11:30');
			const box = column.getBoundingClientRect();
			const item = column.querySelector('[data-selected]')!.getBoundingClientRect();
			const offCenter = item.top + item.height / 2 - (box.top + box.height / 2);
			expect(Math.abs(offCenter)).toBeLessThanOrEqual(1);
		});
	});

	describe('the room of the wheel', () => {
		const frames = async (count: number) => {
			for (let i = 0; i < count; i += 1) await new Promise(requestAnimationFrame);
		};
		/** How far the middle of the selected item is from the middle of the wheel. */
		const offCenter = (wheel: HTMLElement) => {
			const box = wheel.getBoundingClientRect();
			const item = wheel.querySelector('[data-selected]')!.getBoundingClientRect();
			return Math.abs(item.top + item.height / 2 - (box.top + box.height / 2));
		};

		it('does not grow without end when no style limits its height', async () => {
			await render(ClockRootTest);
			const column = getClockColumns()[0]!;
			await frames(10);
			const height = column.clientHeight;
			await frames(20);
			expect(column.clientHeight).toBe(height);
		});

		it('observes its size one time, not again for each new spacer', async () => {
			const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
			try {
				await render(ClockRootTest);
				const column = getClockColumns()[0]!;
				const calls = () => observe.mock.calls.filter(([element]) => element === column).length;
				column.style.height = '120px';
				await frames(10);
				const count = calls();
				column.style.height = '200px';
				await frames(10);
				expect(
					column.querySelector<HTMLElement>('[data-wheel-spacer]')!.clientHeight
				).toBeGreaterThan(60);
				expect(calls()).toBe(count);
			} finally {
				observe.mockRestore();
			}
		});

		it('stops when the limit of its height goes away, and centers when it comes back', async () => {
			await render(ClockRootTest);
			const column = getClockColumns()[0]!;
			column.style.height = '120px';
			await frames(10);
			column.style.height = '';
			await frames(10);
			const height = column.clientHeight;
			await frames(20);
			expect(column.clientHeight).toBe(height);

			column.style.height = '200px';
			await frames(10);
			column.querySelector<HTMLElement>('[data-selected]')!.click();
			await expect.poll(() => offCenter(column)).toBeLessThanOrEqual(1);
		});
	});
});
