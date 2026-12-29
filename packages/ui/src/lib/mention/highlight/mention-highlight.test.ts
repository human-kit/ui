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

	const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;

	function px(element: Element, property: keyof CSSStyleDeclaration) {
		return parseFloat(getComputedStyle(element)[property] as string);
	}

	// Chrome and Firefox leave the padding out of the `clientWidth` of an input, but the Chromium of
	// the tests does not yet: the second case gives the field that width in every engine.
	it.each([
		['as the engine gives it', false],
		['without the padding', true]
	])('copies an input with its clientWidth %s', async (_, withoutPadding) => {
		render(MentionTest, {
			highlight: true,
			field: 'input',
			defaultValue: 'Checkout fails with a saved card #[bug](topic:1)',
			fieldStyle: 'width: 250px; padding: 4px 12px 6px 10px; border-width: 2px;'
		});
		if (withoutPadding) {
			const width = field().offsetWidth - 4 - 22;
			Object.defineProperty(field(), 'clientWidth', { get: () => width });
			// A change of size makes the layer copy the field again.
			field().style.width = '240px';
		}
		await expect.poll(() => layer().offsetWidth).toBe(field().offsetWidth);
		for (const side of sides) {
			expect(px(layer(), `padding${side}`)).toBe(px(field(), `padding${side}`));
		}

		// WebKit gives an input one more pixel of scroll, for the caret after the last character.
		const apart = () => Math.abs(layer().scrollLeft - field().scrollLeft);
		field().scrollLeft = field().scrollWidth;
		field().dispatchEvent(new Event('scroll'));
		await expect.poll(apart).toBeLessThanOrEqual(1);

		// A layer that is clipped to its content box, as a styled field clips it, shows the token
		// whole: it ends where the content box of the field ends.
		const token = layer().querySelector('[data-mention-token]')!.getBoundingClientRect();
		const end = (element: Element) =>
			element.getBoundingClientRect().right -
			px(element, 'borderRightWidth') -
			px(element, 'paddingRight');
		expect(Math.abs(token.right - end(field()))).toBeLessThanOrEqual(1);
		expect(token.right).toBeLessThanOrEqual(end(layer()) + 1);

		// The layer scrolls as far as the field, and no farther.
		layer().scrollLeft = layer().scrollWidth;
		expect(apart()).toBeLessThanOrEqual(1);
	});

	// The Chromium of the tests reserves the room of a scrollbar with `scrollbar-gutter`, and puts it
	// on the left right to left. An engine with no gutter passes with no room.
	it.each([
		['right to left', 'direction: rtl; scrollbar-gutter: stable;'],
		['on both sides', 'scrollbar-gutter: stable both-edges;']
	])('gives the text of a textarea the room that it has, %s', async (_, fieldStyle) => {
		render(MentionTest, { highlight: true, fieldStyle, defaultValue: 'Hi @[Ana Gómez](user:1)' });
		await expect.poll(() => layer().offsetWidth).toBe(field().offsetWidth);
		// The text starts after the left border, the left scrollbar and the padding.
		expect(px(layer(), 'borderLeftWidth') + px(layer(), 'paddingLeft')).toBe(
			field().clientLeft + px(field(), 'paddingLeft')
		);
		const room = (element: HTMLElement) =>
			element.offsetWidth - px(element, 'paddingLeft') - px(element, 'paddingRight');
		const scrollbar = field().offsetWidth - field().clientWidth - 2;
		expect(room(layer())).toBe(room(field()) - scrollbar);
	});
});
