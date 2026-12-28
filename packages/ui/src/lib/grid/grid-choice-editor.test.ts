import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Harness from './grid-choice-editor-test.svelte';

type Rows = { city: string; tags: string[] }[];
const rows = () => (globalThis as unknown as { choiceRows: () => Rows }).choiceRows();
const cell = (id: number, column: string) =>
	document.querySelector<HTMLElement>(
		`[aria-label=Orders] [data-grid-body] [role=row][data-key="${id}"] [data-column="${column}"]`
	)!;
const input = () => document.querySelector<HTMLInputElement>('[data-grid-editor] input');
const options = () => [...document.querySelectorAll<HTMLElement>('[role=option]')];
const editor = () => document.querySelector('[data-grid-editor]');

async function open(id: number, column: string) {
	render(Harness);
	await vi.waitFor(() => expect(cell(id, column)).toBeTruthy());
	cell(id, column).focus();
	await userEvent.keyboard('{Enter}');
	await vi.waitFor(() => expect(document.activeElement).toBe(input()), 8000);
	await vi.waitFor(() => expect(options().length).toBeGreaterThan(0));
}

describe('Grid editor of options with search', () => {
	it('searches, saves with `Enter` and gives the focus back', async () => {
		await open(1, 'city');
		expect(input()!.placeholder).toBe('Lanús');
		await userEvent.keyboard('quil');
		await vi.waitFor(() =>
			expect(options().map((o) => o.textContent!.trim())).toEqual(['Quilmes'])
		);
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(editor()).toBeNull());
		expect(rows()[0].city).toBe('Quilmes');
		expect(document.activeElement).toBe(cell(1, 'city'));
	});

	it('keeps the value with `Escape`', async () => {
		await open(1, 'city');
		await userEvent.keyboard('{ArrowDown}{Escape}');
		await vi.waitFor(() => expect(editor()).toBeNull());
		expect(rows()[0].city).toBe('Lanús');
	});

	it('selects several values, and `Enter` saves them when the list is closed', async () => {
		await open(2, 'tags');
		await userEvent.click(options()[2]);
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(input()!.getAttribute('aria-expanded')).toBe('false'));
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(editor()).toBeNull());
		expect(rows()[1].tags).toEqual(['paid', 'new', 'late']);
	});

	it('has no accessibility violations while it is open', async () => {
		await open(2, 'tags');
		expect(await axeViolations(document.body)).toBe('');
	});
});
