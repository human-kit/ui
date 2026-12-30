import { describe, expect, it } from 'vitest';
import { isArrowToTags, markAfterRemoval, markedTagAction } from './tag-keys.js';

const press = (key: string, init: KeyboardEventInit = {}) =>
	new KeyboardEvent('keydown', { key, ...init });
const act = (key: string, index: number, rtl = false) => markedTagAction(press(key), index, 3, rtl);

describe('the keys on a marked tag', () => {
	it('moves to the tag before, and stays on the first one', () => {
		expect(act('ArrowLeft', 2)).toEqual({ type: 'mark', index: 1 });
		expect(act('ArrowLeft', 0)).toEqual({ type: 'mark', index: 0 });
	});

	it('moves to the tag after, and leaves after the last one', () => {
		expect(act('ArrowRight', 0)).toEqual({ type: 'mark', index: 1 });
		expect(act('ArrowRight', 2)).toEqual({ type: 'leave' });
	});

	it('swaps the arrows right to left', () => {
		expect(act('ArrowRight', 2, true)).toEqual({ type: 'mark', index: 1 });
		expect(act('ArrowLeft', 2, true)).toEqual({ type: 'leave' });
	});

	it('goes to the first and to the last tag', () => {
		expect(act('Home', 2)).toEqual({ type: 'mark', index: 0 });
		expect(act('End', 0)).toEqual({ type: 'mark', index: 2 });
	});

	it.each(['Backspace', 'Delete'])('removes with %s', (key) => {
		expect(act(key, 1)).toEqual({ type: 'remove', next: 1 });
		expect(act(key, 2)).toEqual({ type: 'remove', next: 1 });
		expect(markedTagAction(press(key), 0, 1, false)).toEqual({ type: 'remove', next: null });
	});

	it('marks the tag that takes the place, or the one before at the end', () => {
		expect(markAfterRemoval(0, 3)).toBe(0);
		expect(markAfterRemoval(2, 3)).toBe(1);
		expect(markAfterRemoval(0, 1)).toBeNull();
	});

	it.each(['a', 'Enter', 'Escape', 'ArrowUp', 'ArrowDown', 'Tab', 'Shift', 'F2'])(
		'has nothing to say about %s',
		(key) => {
			expect(act(key, 1)).toBeNull();
		}
	);

	it.each(['ctrlKey', 'metaKey', 'altKey'])('leaves a shortcut with %s alone', (modifier) => {
		for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace', 'Delete']) {
			expect(markedTagAction(press(key, { [modifier]: true }), 1, 3, false)).toBeNull();
		}
	});
});

describe('the arrow from the text to the tags', () => {
	function field(value: string, caret = 0, attributes: Record<string, string> = {}) {
		const input = document.createElement('input');
		for (const [name, text] of Object.entries(attributes)) input.setAttribute(name, text);
		input.value = value;
		if (input.type === 'text') input.setSelectionRange(caret, caret);
		document.body.append(input);
		return input;
	}
	const goes = (input: HTMLInputElement, key: string, init?: KeyboardEventInit) => {
		const result = isArrowToTags(press(key, init), input);
		input.remove();
		return result;
	};

	it('needs the caret at the start', () => {
		expect(goes(field(''), 'ArrowLeft')).toBe(true);
		expect(goes(field('abc'), 'ArrowLeft')).toBe(true);
		expect(goes(field('abc', 1), 'ArrowLeft')).toBe(false);
		expect(goes(field(''), 'ArrowRight')).toBe(false);
	});

	it('is the other arrow right to left', () => {
		expect(goes(field('', 0, { dir: 'rtl' }), 'ArrowRight')).toBe(true);
		expect(goes(field('', 0, { dir: 'rtl' }), 'ArrowLeft')).toBe(false);
	});

	it('leaves the arrow with a modifier to the text and to the browser', () => {
		for (const modifier of ['shiftKey', 'ctrlKey', 'metaKey', 'altKey']) {
			expect(goes(field(''), 'ArrowLeft', { [modifier]: true })).toBe(false);
		}
	});

	it('takes an empty field with no selection to read', () => {
		expect(goes(field('', 0, { type: 'email' }), 'ArrowLeft')).toBe(true);
		expect(goes(field('a@b.co', 0, { type: 'email' }), 'ArrowLeft')).toBe(false);
	});
});
