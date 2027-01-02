import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import GanttKeptTest from './gantt-kept-test.svelte';

const scale = () => document.querySelector<HTMLElement>('[data-gantt-root]')?.dataset.scale;

describe('Gantt.Root, with props in a spread', () => {
	it('keeps the scale that the user chose when another prop changes', async () => {
		await render(GanttKeptTest);
		expect(scale()).toBe('day');
		await userEvent.click(page.getByRole('button', { name: 'Zoom out', exact: true }));
		const zoomed = scale();
		expect(zoomed).not.toBe('day');

		await userEvent.click(page.getByRole('button', { name: 'Change a prop', exact: true }));
		expect(scale()).toBe(zoomed);
	});
});
