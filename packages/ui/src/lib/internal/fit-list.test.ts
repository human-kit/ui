import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import FitListTest from './fit-list-test.svelte';

// A short viewport, for example with the keyboard of a phone open: the panel has less room than
// the list needs. One of them scrolls, and the padding and the border of the panel stay.

const KINDS = ['ComboBox', 'Select'] as const;

const rect = (element: Element) => element.getBoundingClientRect();
const scrolls = (element: Element) =>
	['auto', 'scroll'].includes(getComputedStyle(element).overflowY) &&
	element.scrollHeight > element.clientHeight + 1;

async function open(props: { kind: (typeof KINDS)[number]; scrollsOn?: 'list' | 'panel' }) {
	await render(FitListTest, props);
	await userEvent.click(document.querySelector('[data-testid="open"]')!);
	await expect.poll(() => document.querySelector('[role="listbox"]')).not.toBeNull();
	const list = document.querySelector<HTMLElement>('[role="listbox"]')!;
	const panel = list.parentElement!;
	await expect.poll(() => panel.style.maxHeight).not.toBe('');
	const rows = () => list.querySelectorAll('[role="option"]');
	return { list, panel, rows };
}

describe.each(KINDS)('%s.Popover in a short viewport', (kind) => {
	it('lets only the list scroll, inside the padding and the border of the panel', async () => {
		const { list, panel, rows } = await open({ kind });

		await expect.poll(() => scrolls(list)).toBe(true);
		await expect.poll(() => panel.scrollHeight - panel.clientHeight).toBe(0);
		// 12px of padding and 3px of border under the list.
		expect(rect(panel).bottom - rect(list).bottom).toBeCloseTo(15, 0);
		expect(rect(panel).bottom).toBeLessThanOrEqual(window.innerHeight);

		list.scrollTop = list.scrollHeight;
		const last = rows()[rows().length - 1];
		expect(rect(last).bottom).toBeLessThanOrEqual(rect(list).bottom + 1);
	});

	it('lets only the panel scroll when the list has no scroll of its own', async () => {
		const { list, panel, rows } = await open({ kind, scrollsOn: 'panel' });

		await expect.poll(() => scrolls(panel)).toBe(true);
		expect(scrolls(list)).toBe(false);
		expect(list.style.maxHeight).toBe('');

		panel.scrollTop = panel.scrollHeight;
		const last = rows()[rows().length - 1];
		expect(rect(last).bottom).toBeLessThanOrEqual(rect(panel).bottom);
	});
});

it('Select shows its selected option when it opens in a short viewport', async () => {
	const { list, rows } = await open({ kind: 'Select' });
	const selected = () => rows()[rows().length - 1];

	await expect.poll(() => document.activeElement).toBe(selected());
	await expect.poll(() => rect(selected()).bottom - rect(list).bottom).toBeLessThanOrEqual(1);
});
