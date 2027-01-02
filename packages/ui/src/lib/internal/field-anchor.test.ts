import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { ComponentProps } from 'svelte';
import FieldAnchorTest from './field-anchor-test.svelte';
import DateRangeTypedTest from './field-anchor-range-test.svelte';

type Props = ComponentProps<typeof FieldAnchorTest>;

afterEach(() => document.documentElement.removeAttribute('dir'));

async function open(props: Props) {
	const screen = await render(FieldAnchorTest, props);
	await userEvent.click(screen.getByRole('button', { name: 'Open', exact: true }));
	const panel = screen.getByRole('dialog', { name: 'Panel' });
	await expect.element(panel).toBeInTheDocument();
	const rectOf = (selector: string) =>
		document.querySelector(selector)!.getBoundingClientRect() as DOMRect;
	const inputs = () =>
		[...document.querySelectorAll('[role="group"][aria-label]')].map((group) =>
			group.getBoundingClientRect()
		);
	return {
		panel: () => panel.element().getBoundingClientRect(),
		trigger: () => rectOf('[aria-haspopup="dialog"]'),
		firstInput: () => inputs()[0],
		lastInput: () => inputs().at(-1)!
	};
}

// The panel is on a whole pixel of the device.
const within = (distance: number) => Math.abs(distance) < 1;

describe.each(['date', 'range', 'time'] as const)('the panel of the %s picker', (picker) => {
	describe.each([
		['with an element around the field', true],
		['with no element around the field', false]
	])('%s', (_, wrapper) => {
		it.each(['bottom-end', 'top-end'] as const)(
			'ends at the trigger with %s',
			async (placement) => {
				const field = await open({ picker, wrapper, placement });
				await expect.poll(() => field.panel().right - field.trigger().right).toSatisfy(within);
			}
		);

		it('starts at the input by default, at the same distance as before', async () => {
			const field = await open({ picker, wrapper });
			await expect.poll(() => field.panel().left - field.firstInput().left).toSatisfy(within);
			expect(field.panel().top - field.firstInput().bottom - 4).toSatisfy(within);
		});

		it('starts at a trigger that is before the input', async () => {
			const field = await open({ picker, wrapper, triggerFirst: true });
			await expect.poll(() => field.panel().left - field.trigger().left).toSatisfy(within);
		});
	});

	it('ends at the last input when the trigger is before the input', async () => {
		const field = await open({ picker, triggerFirst: true, placement: 'bottom-end' });
		await expect.poll(() => field.panel().right - field.lastInput().right).toSatisfy(within);
	});

	it('is in the middle of the field with a placement that has no alignment', async () => {
		const field = await open({ picker, placement: 'bottom' });
		const middle = () => (field.firstInput().left + field.trigger().right) / 2;
		await expect
			.poll(() => field.panel().left + field.panel().width / 2 - middle())
			.toSatisfy(within);
	});

	it('ends at the trigger in a right-to-left page', async () => {
		document.documentElement.dir = 'rtl';
		const field = await open({ picker, placement: 'bottom-end' });
		await expect.poll(() => field.panel().left - field.trigger().left).toSatisfy(within);
	});

	it('does not count a trigger in the row below the input', async () => {
		const field = await open({ picker, triggerBelow: true });
		expect(field.trigger().right).toBeLessThan(field.firstInput().left);
		await expect.poll(() => field.panel().left - field.firstInput().left).toSatisfy(within);
	});

	it('does not count a trigger that is not in the layout', async () => {
		const field = await open({ picker, hiddenTrigger: true, placement: 'bottom-end' });
		await expect.poll(() => field.panel().right - field.lastInput().right).toSatisfy(within);
	});
});

it('follows the end input of the range picker while the panel is open', async () => {
	const screen = await render(DateRangeTypedTest);
	const end = screen.getByRole('group', { name: 'End' }).element();
	// The calendar opens at the month of today.
	const [year, month] = new Date().toISOString().split('-');
	const day = (date: string) =>
		document.querySelector(`[role="button"][data-date="${year}-${month}-${date}"]`)!;
	await userEvent.click(screen.getByRole('spinbutton').first());
	await userEvent.keyboard(`${month}11${year}`);
	const width = end.getBoundingClientRect().width;
	await userEvent.click(screen.getByRole('button', { name: 'Calendar' }));
	await userEvent.click(day('11'));
	await userEvent.click(day('20'));
	await expect.poll(() => end.textContent).toContain(year);
	expect(end.getBoundingClientRect().width).not.toBeCloseTo(width, 0);
	const panel = () => document.querySelector('[role="dialog"]')!.getBoundingClientRect();
	const trigger = () => document.querySelector('[aria-haspopup="dialog"]')!.getBoundingClientRect();
	await expect.poll(() => panel().right - trigger().right).toSatisfy(within);
});
