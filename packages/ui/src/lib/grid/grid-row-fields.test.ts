import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Lines from './grid-row-fields-test.svelte';

const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const grid = () => document.querySelector<HTMLElement>('[role="grid"]')!;
const label = () => document.activeElement?.getAttribute('aria-label');
const scroll = async (top: number) => {
	grid().scrollTop = top;
	await settle();
};

describe('Grid: fields in the cells of an interactive column', () => {
	it('does not give the draft of a row to the row that takes its place', async () => {
		const screen = await render(Lines);
		await userEvent.fill(screen.getByRole('textbox', { name: 'Line 2', exact: true }), 'draft');
		(document.activeElement as HTMLElement).blur();
		await scroll(3000);
		const wrong = [...document.querySelectorAll<HTMLInputElement>('input[data-draft]')];
		expect(wrong.filter((field) => field.getAttribute('aria-label') !== 'Line 2')).toEqual([]);
	});

	it.each(['none', 'grid'] as const)(
		'keeps the focus and the draft when other rows change: %s',
		async (navigation) => {
			const screen = await render(Lines, { navigation });
			await userEvent.click(screen.getByRole('textbox', { name: 'Line 4', exact: true }));
			await userEvent.keyboard('{End}+');
			screen.component.remove(1);
			await settle();
			await userEvent.keyboard('!');
			expect(label()).toBe('Line 4');
			expect((document.activeElement as HTMLInputElement).value).toBe('Line 4+!');
			screen.component.reverse();
			await settle();
			expect(label()).toBe('Line 4');
			expect((document.activeElement as HTMLInputElement).value).toBe('Line 4+!');
		}
	);

	it('moves the focus to the same control of the next row when its row goes', async () => {
		const screen = await render(Lines);
		await userEvent.click(screen.getByRole('button', { name: 'Remove Line 1', exact: true }));
		await settle();
		expect(label()).toBe('Remove Line 2');
	});
});
