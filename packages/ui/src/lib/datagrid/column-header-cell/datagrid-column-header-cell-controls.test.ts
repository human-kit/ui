import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ControlsTest from './datagrid-column-header-cell-controls-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const focused = () => document.activeElement?.getAttribute('data-testid');

describe('DataGrid.ColumnHeaderCell with controls of the consumer', () => {
	it('lets the user write in a field with the mouse and the keys that edit the text', async () => {
		await render(ControlsTest);
		const field = get('filter') as HTMLInputElement;

		await userEvent.click(field);
		expect(focused()).toBe('filter');
		await userEvent.keyboard('ra');
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}la');
		await userEvent.keyboard('{Home}c{End}');
		expect(focused()).toBe('filter');
		expect(field.value).toBe('clara');
		await expect.poll(() => document.querySelectorAll('[data-testid$="-name"]').length).toBe(2);
	});

	it('leaves the focus on a button that the user presses', async () => {
		await render(ControlsTest);
		await userEvent.click(get('options'));
		expect(get('opened').textContent).toBe('1');
		expect(focused()).toBe('options');
	});

	it('moves from the cell of a button with the arrows that the button does not use', async () => {
		await render(ControlsTest);
		await userEvent.click(get('menu'));
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('menu');

		await userEvent.click(get('options'));
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('ana-city');

		await userEvent.click(get('options'));
		await userEvent.keyboard('{ArrowRight}');
		expect(focused()).toBe('header-zip');
	});
});
