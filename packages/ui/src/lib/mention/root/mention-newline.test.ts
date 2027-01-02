import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from './mention-test.svelte';

// Shift+Enter is a new line in a field that can hold one, also with the suggestions open.

const field = () => document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
const popupOpen = () => !!document.querySelector('[data-mention-popup][data-state="open"]');
const shiftEnter = () => userEvent.keyboard('{Shift>}{Enter}{/Shift}');

async function open(kind: 'input' | 'textarea') {
	const items = [
		{ id: '1', label: 'Alba' },
		{ id: '2', label: 'Alma' }
	];
	await render(MentionTest, { field: kind, triggers: [{ char: '@', items }] });
	await userEvent.click(field());
	await userEvent.keyboard('@al');
	await expect.poll(popupOpen).toBe(true);
}

describe('Mention, Shift+Enter with the suggestions open', () => {
	it('adds a new line in a textarea, and picks nothing', async () => {
		await open('textarea');
		await shiftEnter();
		expect(field().value).toBe('@al\n');
		await expect.poll(popupOpen).toBe(false);
	});

	it('picks in an input, which has no new line', async () => {
		await open('input');
		await shiftEnter();
		await expect.poll(() => field().value).toBe('@Alba ');
	});
});
