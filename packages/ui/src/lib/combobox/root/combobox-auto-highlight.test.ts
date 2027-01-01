import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxAutoHighlightTest from './combobox-auto-highlight-test.svelte';

type Props = Parameters<typeof render<typeof ComboBoxAutoHighlightTest>>[1];

let shield: HTMLElement;

// The real mouse stays where an earlier file left it, and a row under it takes the highlight.
beforeEach(async () => {
	shield = document.createElement('div');
	shield.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 20px; height: 20px';
	document.body.append(shield);
	await userEvent.hover(shield);
});

afterEach(() => shield.remove());

async function setup(props: Props = {}) {
	const screen = await render(ComboBoxAutoHighlightTest, props);
	const input = screen.getByRole('combobox').element() as HTMLInputElement;
	input.focus();
	return { screen, input };
}

/** The text of the option that `aria-activedescendant` points at, which must be in the DOM. */
function active(input: HTMLInputElement) {
	const id = input.getAttribute('aria-activedescendant');
	if (!id) return null;
	return document.getElementById(id)?.textContent?.trim() ?? `missing: ${id}`;
}

const options = () =>
	Array.from(document.querySelectorAll('[role="option"]')).map((o) => o.textContent?.trim());
const value = () => document.querySelector('[data-value]')?.textContent;
const frames = async () => {
	for (let i = 0; i < 4; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
};

describe('ComboBox autoHighlight', () => {
	it('is off by default: the text highlights nothing and Enter selects nothing', async () => {
		const { input } = await setup();

		await userEvent.keyboard('sp');
		await expect.poll(options).toEqual(['Spain']);
		await frames();
		expect(active(input)).toBeNull();

		await userEvent.keyboard('{Enter}');
		await frames();
		expect(value()).toBe('null');
	});

	it('highlights the first match, and Enter selects it', async () => {
		const { input } = await setup({ autoHighlight: true });

		await userEvent.keyboard('sp');
		await expect.poll(() => active(input)).toBe('Spain');
		expect(document.querySelector('[data-focused="true"][role="option"]')?.textContent).toContain(
			'Spain'
		);

		await userEvent.keyboard('{Enter}');
		await expect.poll(value).toBe('"es"');
		expect(input.value).toBe('Spain');
	});

	it('follows the first match on each change of the text', async () => {
		const { input } = await setup({ autoHighlight: true });

		await userEvent.keyboard('a');
		await expect.poll(() => active(input)).toBe('Argentina');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => active(input)).toBe('Brazil');
		await userEvent.keyboard('p');
		await expect.poll(() => active(input)).toBe('Japan');
	});

	it('does not highlight on open, nor after the text is deleted', async () => {
		const { input } = await setup({ autoHighlight: true });

		await userEvent.keyboard('i');
		await expect.poll(() => active(input)).toBe('Argentina');
		await userEvent.keyboard('{Backspace}');
		await expect.poll(options).toHaveLength(7);
		await frames();
		expect(active(input)).toBeNull();
	});

	it('skips the disabled matches', async () => {
		const { input } = await setup({
			autoHighlight: true,
			disabledIds: ['ar'],
			disabledKeys: ['br']
		});

		await userEvent.keyboard('a');
		await expect.poll(() => active(input)).toBe('France');
		await userEvent.keyboard('{Enter}');
		await expect.poll(value).toBe('"fr"');
	});

	it('highlights nothing when each match is disabled', async () => {
		const { input } = await setup({ autoHighlight: true, disabledIds: ['es'] });

		await userEvent.keyboard('sp');
		await expect.poll(options).toEqual(['Spain']);
		await frames();
		expect(active(input)).toBeNull();
	});

	it('highlights nothing when there is no match', async () => {
		const { input } = await setup({ autoHighlight: true });

		await userEvent.keyboard('spz');
		await expect.poll(options).toEqual(['No items selected']);
		expect(active(input)).toBeNull();
	});

	it('passes over an action row that the filter does not touch', async () => {
		const onCreate = vi.fn();
		const { input } = await setup({ autoHighlight: true, withCreate: true, onCreate });

		await userEvent.keyboard('sp');
		await expect.poll(options).toEqual(['Create', 'Spain']);
		await expect.poll(() => active(input)).toBe('Spain');

		await userEvent.keyboard('z');
		await expect.poll(options).toEqual(['Create']);
		await frames();
		expect(active(input)).toBeNull();
		await userEvent.keyboard('{Enter}');
		expect(onCreate).not.toHaveBeenCalled();
	});

	it('goes to the first result when a server replaces the results', async () => {
		const spain = { id: 'es', name: 'Spain' };
		const { screen, input } = await setup({ autoHighlight: true, remote: [spain] });

		await userEvent.keyboard('s');
		await expect.poll(() => active(input)).toBe('Spain');

		await screen.rerender({ remote: [{ id: 'se', name: 'Sweden' }, spain] });
		await expect.poll(() => active(input)).toBe('Sweden');

		// The user moved the highlight: new results do not take it away.
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => active(input)).toBe('Spain');
		await screen.rerender({ remote: [{ id: 'sk', name: 'Slovakia' }, spain] });
		await expect.poll(options).toEqual(['Slovakia', 'Spain']);
		await frames();
		expect(active(input)).toBe('Spain');
	});

	it('continues to search after a selection in the multiple mode', async () => {
		const { input } = await setup({ autoHighlight: true, selectionMode: 'multiple' });

		await userEvent.keyboard('sp');
		await expect.poll(() => active(input)).toBe('Spain');
		await userEvent.keyboard('{Enter}');
		await expect.poll(value).toBe('["es"]');
		await userEvent.keyboard('ja');
		await expect.poll(() => active(input)).toBe('Japan');
		await userEvent.keyboard('{Enter}');
		await expect.poll(value).toBe('["es","jp"]');
	});

	it('works in a virtualized list, also when the first match is disabled', async () => {
		const { input } = await setup({ autoHighlight: true, virtualized: true, disabledIds: ['ar'] });

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => active(input)).not.toBeNull();
		await userEvent.keyboard('{End}');
		await expect.poll(() => active(input)).toBe('United States');

		await userEvent.keyboard('a');
		await expect.poll(() => active(input)).toBe('Brazil');
		await userEvent.keyboard('{Enter}');
		await expect.poll(value).toBe('"br"');
	});
});
