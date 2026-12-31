/**
 * Compositions through the input method path of Chromium (`Input.imeSetComposition`), on the two
 * engines. The browser makes the events, the changes of the DOM and the selection.
 */
import { describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { RICH, both, doc, p, text, type Harness, type Scene } from './harness.js';

const chromium = navigator.userAgent.includes('Chrome/');
const session = () =>
	cdp() as unknown as { send(method: string, params?: unknown): Promise<unknown> };

const compose = async (h: Harness, value: string) => {
	await session().send('Input.imeSetComposition', {
		text: value,
		selectionStart: value.length,
		selectionEnd: value.length
	});
	await h.wait(15);
	h.snapshot(`compose ${value}`);
};
const commit = async (h: Harness, value: string) => {
	await session().send('Input.insertText', { text: value });
	await h.wait(50);
	h.snapshot(`commit ${value}`);
};

describe.skipIf(!chromium)('real compositions', () => {
	const same = (scene: Scene) =>
		it(scene.name, { timeout: 60_000 }, async () => {
			const { before, after } = await both(scene);
			for (let i = 0; i < before.length; i++) {
				expect(after[i], `step ${i}: ${before[i].step}`).toEqual(before[i]);
			}
			expect(after.length).toBe(before.length);
		});
	const inputs: [string, string[], string][] = [
		['Chinese', ['n', 'ni', 'nih', 'nihao'], '你好'],
		['Japanese', ['k', 'か', 'かん', 'かんじ', '漢字'], '漢字'],
		['Korean', ['ㅎ', '하', '한'], '한'],
		['a dead key', ['´'], 'é'],
		['a canceled one', ['a', 'ab', ''], '']
	];
	for (const [name, steps, end] of inputs) {
		for (const [place, from, to] of [
			['plain text', 4, 4],
			['the start of the block', 1, 1],
			['the start of bold', 7, 7],
			['the end of bold', 11, 11],
			['after a link', 32, 32],
			['inside code', 40, 40],
			['before a chip', 47, 47],
			['after a chip', 48, 48],
			['a list item', 82, 82],
			['the empty block', -1, -1],
			['a selection', 3, 9],
			['a selection over blocks', 8, 40]
		] as [string, number, number][]) {
			same({
				name: `${name} in ${place}`,
				value: RICH,
				run: async (h) => {
					h.focus();
					const last = h.composer.state.doc.content.size - 1;
					h.select(from < 0 ? last : from, to < 0 ? last : to);
					for (const step of steps) await compose(h, step);
					if (end) await commit(h, end);
					await h.type('.');
					h.snapshot('typed after');
					h.composer.run('undo');
					h.snapshot('undo');
				}
			});
		}
	}
	same({
		name: 'two in a row, with marks',
		value: doc(p('ab', text('cd', 'bold'))),
		run: async (h) => {
			h.focus();
			h.select(3);
			h.composer.run('italic');
			await compose(h, 'x');
			await compose(h, 'xy');
			await commit(h, '好');
			await compose(h, 'z');
			await commit(h, '的');
			await h.press('{Enter}');
			h.snapshot('enter');
			await compose(h, 'w');
			await commit(h, '我');
		}
	});
	same({
		name: 'a change of the document in the middle',
		value: RICH,
		run: async (h) => {
			h.focus();
			h.select(4);
			await compose(h, 'に');
			h.composer.dispatch(h.composer.state.tr.insertText('REMOTE ', 33));
			h.snapshot('another block');
			await compose(h, 'にほ');
			h.composer.dispatch(h.composer.state.tr.insertText('X', 1));
			h.snapshot('the same block');
			await compose(h, 'にほん');
			await commit(h, '日本');
		}
	});
});
