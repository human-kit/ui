import { describe, it, expect } from 'vitest';
import { MentionHistory, type MentionFieldState } from './history.js';
import type { MentionRange } from './markup.js';

const ANA: MentionRange = { start: 0, end: 4, token: { trigger: '@', id: 'u2', label: 'Ana' } };
const TAGGED: MentionFieldState = { text: '@Ana', ranges: [ANA] };
const LONGER: MentionFieldState = { text: '@Ana x', ranges: [ANA] };
const EMPTY: MentionFieldState = { text: '', ranges: [] };
/** A text as the browser gives it back: with no mentions. */
const given = (text: string): MentionFieldState => ({ text, ranges: [] });

// The orders that only some browsers make, and thus the field tests cannot.
describe('MentionHistory', () => {
	it('finds a state of the redo side for an undo, as WebKit can ask', () => {
		const history = new MentionHistory();
		history.record(TAGGED);
		history.record(LONGER);
		history.travel(false, given('@Ana'));
		expect(history.travel(false, given('@Ana x'))).toEqual([ANA]);
	});

	it('finds a state of the undo side for a redo', () => {
		const history = new MentionHistory();
		history.record(TAGGED);
		history.record(EMPTY);
		expect(history.travel(true, given('@Ana'))).toEqual([ANA]);
	});

	it('keeps both sides after a text that the field did not have', () => {
		const history = new MentionHistory();
		history.record(TAGGED);
		history.record(LONGER);
		history.record(EMPTY);
		history.travel(false, given('@Ana x'));
		history.travel(false, given('something else'));
		expect(history.travel(false, given('@Ana'))).toEqual([ANA]);
		expect(history.travel(true, given('@Ana x'))).toEqual([ANA]);
	});
});
