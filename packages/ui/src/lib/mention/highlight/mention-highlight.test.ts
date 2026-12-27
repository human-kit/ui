import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function layer() {
	return document.querySelector('[data-mention-highlight]') as HTMLDivElement;
}

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

describe('Mention.Highlight', () => {
	it('makes the text of the field, with a span around each token', () => {
		render(MentionTest, {
			highlight: true,
			defaultValue: 'Hi @[Ana Gómez](user:1) and #[design](topic:1)'
		});
		const tokens = Array.from(layer().querySelectorAll('[data-mention-token]'));
		expect(tokens.map((token) => token.textContent)).toEqual(['@Ana Gómez', '#design']);
		expect(tokens.map((token) => token.getAttribute('data-trigger'))).toEqual(['@', '#']);
		// The same text as the field, and a zero-width space that keeps a last empty line.
		expect(layer().textContent).toBe(`${field().value}\u200b`);
		expect(layer().getAttribute('aria-hidden')).toBe('true');
	});

	it('follows the edits of the field', async () => {
		render(MentionTest, { highlight: true });
		await userEvent.click(field());
		await userEvent.keyboard('to @c{Enter}');
		await expect
			.poll(() => layer().querySelector('[data-mention-token]')?.textContent)
			.toBe('@Carla Ruiz');
		await userEvent.keyboard('{Backspace}{Backspace}');
		await expect.poll(() => layer().querySelector('[data-mention-token]')).toBeNull();
	});

	it('copies the text layout of the field and follows its scroll', async () => {
		render(MentionTest, {
			highlight: true,
			defaultValue: Array.from({ length: 12 }, (_, index) => `line ${index}`).join('\n')
		});
		const style = getComputedStyle(layer());
		expect(style.fontFamily).toBe(getComputedStyle(field()).fontFamily);
		expect(style.lineHeight).toBe('20px');
		expect(style.whiteSpace).toBe('pre-wrap');
		field().scrollTop = 40;
		field().dispatchEvent(new Event('scroll'));
		await expect.poll(() => layer().scrollTop).toBe(field().scrollTop);
	});

	it('puts each token at the same place as in the field', async () => {
		render(MentionTest, {
			highlight: true,
			defaultValue: 'some words before @[Ana Gómez](user:1)'
		});
		const token = layer().querySelector('[data-mention-token]') as HTMLElement;
		const box = field().getBoundingClientRect();
		const rect = token.getBoundingClientRect();
		// "some words before " is 18 monospace characters after the padding and the border.
		const charWidth = rect.width / '@Ana Gómez'.length;
		expect(rect.left - box.left).toBeCloseTo(5 + 18 * charWidth, 0);
	});

	it('lays the tokens out again when the direction of the page changes', async () => {
		render(MentionTest, { highlight: true, defaultValue: 'Hi @[Ana Gómez](user:1)' });
		expect(getComputedStyle(layer()).direction).toBe('ltr');
		// The observer of the size runs once at the start: it must not be what copies the change.
		await new Promise((resolve) => setTimeout(resolve, 100));
		try {
			document.documentElement.dir = 'rtl';
			await expect.poll(() => getComputedStyle(layer()).direction).toBe('rtl');
			const token = layer().querySelector('[data-mention-token]') as HTMLElement;
			// Right to left, the line starts at the right side of the field.
			const box = field().getBoundingClientRect();
			expect(box.right - token.getBoundingClientRect().right).toBeLessThan(40);
		} finally {
			document.documentElement.removeAttribute('dir');
		}
	});
});
