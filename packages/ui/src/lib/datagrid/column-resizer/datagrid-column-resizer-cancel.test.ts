import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from '../root/datagrid-many-rows-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const widths = () =>
	['name', 'city', 'zip', 'phone', 'mail', 'note'].map((id) =>
		Math.round(get(`header-${id}`).getBoundingClientRect().width)
	);
const grid = () => document.querySelector<HTMLElement>('[role="grid"]')!;

async function setup() {
	const onColumnResizeEnd = vi.fn();
	const style = 'border-collapse: collapse;';
	await render(ManyRowsTest, { resizer: true, onColumnResizeEnd, style });
	grid().parentElement!.style.width = '600px';
	await expect.poll(widths).toEqual([100, 100, 100, 100, 100, 100]);
	return { onColumnResizeEnd };
}

/** The columns share the width of the table, as they did before the resize. */
async function expectFlexible() {
	await expect.poll(widths).toEqual([100, 100, 100, 100, 100, 100]);
	grid().parentElement!.style.width = '900px';
	await expect.poll(widths).toEqual([150, 150, 150, 150, 150, 150]);
}

describe('DataGrid.ColumnResizer after a canceled resize', () => {
	it('lets the columns follow the width of the table again after Escape on the keyboard', async () => {
		const { onColumnResizeEnd } = await setup();
		get('resizer-name').focus();
		await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
		await expect.poll(() => widths()[0]).toBe(132);

		await userEvent.keyboard('{Escape}');
		await expectFlexible();
		expect(onColumnResizeEnd).toHaveBeenCalledExactlyOnceWith(new Map());
	});

	it('lets the columns follow the width of the table again after Escape in a drag', async () => {
		await setup();
		const { x, y } = get('resizer-name').getBoundingClientRect();
		const fire = (type: string, clientX: number) =>
			get('resizer-name').dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					pointerId: 5,
					isPrimary: true,
					clientX,
					clientY: y + 4
				})
			);
		fire('pointerdown', x + 4);
		fire('pointermove', x + 44);
		await expect.poll(() => widths()[0]).toBe(140);

		await userEvent.keyboard('{Escape}');
		await expectFlexible();
	});

	it('goes back to the width that the user set before', async () => {
		await setup();
		get('resizer-name').focus();
		await userEvent.keyboard('{Enter}{ArrowRight}{Enter}');
		await expect.poll(() => widths()[0]).toBe(116);

		await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
		await expect.poll(() => widths()[0]).toBe(148);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => widths()[0]).toBe(116);
	});
});
