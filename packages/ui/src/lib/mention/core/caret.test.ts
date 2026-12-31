import { describe, it, expect, afterEach } from 'vitest';
import { caretRectInViewport, measureCaret } from './caret.js';

const style =
	'width: 200px; font: 16px/20px monospace; padding: 4px; border: 2px solid; box-sizing: content-box;';

function make<T extends HTMLElement>(tag: string, value: string, extra = ''): T {
	const element = document.createElement(tag) as T & { value: string };
	element.setAttribute('style', style + extra);
	element.value = value;
	document.body.appendChild(element);
	return element;
}

afterEach(() => {
	document.body.innerHTML = '';
});

describe('measureCaret', () => {
	it('moves right by one character width for each character in a textarea', () => {
		const field = make<HTMLTextAreaElement>('textarea', 'abcdef');
		const zero = measureCaret(field, 0)!;
		const three = measureCaret(field, 3)!;
		expect(zero.left).toBeCloseTo(6, 0);
		// The height of the caret depends on the font and the engine. Its middle is, to the pixel, the
		// middle of the line.
		expect(Math.abs(zero.top + zero.height / 2 - (2 + 4 + 10))).toBeLessThanOrEqual(1);
		expect(three.left - zero.left).toBeGreaterThan(20);
		expect(three.top).toBe(zero.top);
		expect(zero.height).toBeGreaterThan(0);
	});

	it('goes to the next line after a line break and after a wrap', () => {
		const field = make<HTMLTextAreaElement>('textarea', `ab\ncd ${'x'.repeat(40)}`);
		const first = measureCaret(field, 1)!;
		const second = measureCaret(field, 4)!;
		expect(second.top - first.top).toBeCloseTo(20, 0);
		// The long word does not fit on the second line: it wraps to the third.
		const wrapped = measureCaret(field, field.value.length)!;
		expect(wrapped.top).toBeGreaterThan(second.top);
	});

	it('puts the caret of an input in the middle of its height', () => {
		const field = make<HTMLInputElement>('input', 'hello', 'height: 40px;');
		const caret = measureCaret(field, 2)!;
		expect(caret.top + caret.height / 2).toBeCloseTo(2 + 4 + 20, 0);
	});

	it('measures from the right in a right-to-left field', () => {
		const field = make<HTMLTextAreaElement>('textarea', 'שלום', 'direction: rtl;');
		const start = measureCaret(field, 0)!;
		const end = measureCaret(field, 4)!;
		expect(end.left).toBeLessThan(start.left);
	});

	// The Chromium of the tests reserves the room of a scrollbar with `scrollbar-gutter`, and puts it
	// on the left right to left. An engine with no gutter passes with no room.
	it.each([
		['right to left', 'שלום', 'direction: rtl; text-align: left;'],
		['left to right', 'abcd', 'text-align: right;']
	])('leaves the room of a gutter in a textarea that does not scroll, %s', (_, line, extra) => {
		const field = make<HTMLTextAreaElement>(
			'textarea',
			`${line}\nx`,
			`box-sizing: border-box; scrollbar-gutter: stable; ${extra}`
		);
		// The end of the first line is at one side of the content box.
		const rtl = extra.startsWith('direction');
		const side = rtl ? field.clientLeft + 4 : field.clientLeft + field.clientWidth - 4;
		expect(Math.abs(measureCaret(field, line.length)!.left - side)).toBeLessThanOrEqual(1);
	});

	it('removes its mirror from the document', () => {
		const field = make<HTMLTextAreaElement>('textarea', 'abc');
		const before = document.body.childElementCount;
		measureCaret(field, 1);
		expect(document.body.childElementCount).toBe(before);
	});
});

describe('caretRectInViewport', () => {
	it('adds the box of the field and takes away its scroll', () => {
		const field = make<HTMLTextAreaElement>(
			'textarea',
			Array.from({ length: 20 }, () => 'line').join('\n'),
			'height: 60px;'
		);
		const coordinates = measureCaret(field, 30)!;
		const before = caretRectInViewport(field, coordinates);
		field.scrollTop = 40;
		const after = caretRectInViewport(field, coordinates);
		expect(before.top - after.top).toBe(field.scrollTop);
		expect(before.left).toBeCloseTo(field.getBoundingClientRect().left + coordinates.left, 5);
	});
});
