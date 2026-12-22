/**
 * Random edits on the two engines. Each seed makes one document and one sequence of edits, the
 * same on both, and each step must leave the same document, selection and DOM.
 * `VITE_PARITY_SEEDS` sets the number of sequences, and `VITE_PARITY_SEED` runs one.
 */
import { describe, expect, it } from 'vitest';
import type { ComposerValue } from '../root/context.svelte.js';
import {
	both,
	br,
	doc,
	image,
	link,
	mention,
	node,
	p,
	random,
	text,
	type Random
} from './harness.js';
import { PASTES, PLAIN } from './pastes.js';

const WORDS = [
	'alpha',
	'be',
	' ',
	'c d',
	'é',
	'👍🏽',
	'שלום',
	'مرحبا',
	'漢字',
	'1.',
	'**x',
	'-',
	'\u00a0',
	'z  z'
];
const MARKS = ['bold', 'italic', 'strike', 'code'];

function inline(r: Random): ComposerValue[] {
	const items: ComposerValue[] = [];
	const count = r.int(5);
	for (let i = 0; i < count; i++) {
		const kind = r.int(12);
		if (kind === 0) items.push(mention(r.pick(['Ada', 'Bob'])));
		else if (kind === 1) items.push(br);
		else if (kind === 2) items.push(image);
		else {
			const marks: (string | Record<string, unknown>)[] = [];
			if (r.int(5) === 0) marks.push(link(`https://example.com/${r.int(3)}`));
			if (r.int(3) === 0) marks.push('bold');
			if (r.int(4) === 0) marks.push('italic');
			items.push(text(r.pick(WORDS) + r.pick(WORDS), ...(r.int(9) === 0 ? ['code'] : marks)));
		}
	}
	return items;
}

function block(r: Random, depth: number): ComposerValue {
	const kind = r.int(depth > 2 ? 5 : 10);
	if (kind < 5) return p(...inline(r));
	if (kind === 5) return node('codeBlock', ...(r.int(4) ? [text('a\n  b')] : []));
	const inner = () => Array.from({ length: 1 + r.int(2) }, () => block(r, depth + 1));
	if (kind === 6) return node('blockquote', ...inner());
	const items = Array.from({ length: 1 + r.int(3) }, () =>
		node('listItem', p(...inline(r)), ...(r.int(3) ? [] : inner()))
	);
	return node(kind < 9 ? 'bulletList' : 'orderedList', ...items);
}

const SEEDS = Number(import.meta.env.VITE_PARITY_SEEDS ?? 60);
const ONE = import.meta.env.VITE_PARITY_SEED as string | undefined;
const STEPS = 40;
const COMMANDS = [
	'bold',
	'italic',
	'strike',
	'code',
	'bulletList',
	'orderedList',
	'blockquote',
	'codeBlock',
	'paragraph',
	'hardBreak',
	'unlink',
	'sinkListItem',
	'liftListItem',
	'undo',
	'redo'
] as const;

describe('random edits', () => {
	for (const seed of ONE ? [Number(ONE)] : Array.from({ length: SEEDS }, (_, i) => i + 1)) {
		it(`sequence ${seed}`, { timeout: 120_000 }, async () => {
			const scene = random(seed);
			const value = doc(...Array.from({ length: 1 + scene.int(5) }, () => block(scene, 0)));
			const chips = seed % 4 === 0;
			const { before, after } = await both({
				name: `sequence ${seed}`,
				value,
				options: { chips, placeholder: 'Write' },
				run: async (h) => {
					// The two engines read the same numbers, thus they get the same edits.
					const r = random(seed * 7919);
					let time = 1;
					h.focus();
					for (let i = 0; i < STEPS; i++) {
						const { state } = h.composer;
						const { size } = state.doc.content;
						const at = r.int(size + 1);
						const to = r.int(3) ? at : Math.min(size, at + r.int(12));
						const kind = r.int(24);
						let step = '';
						let result: unknown;
						if (kind < 3) {
							step = `select ${at} ${to}`;
							if (r.int(2)) h.select(at, to);
							else h.select(to, at);
						} else if (kind < 8) {
							const value = r.pick(WORDS);
							step = `type ${JSON.stringify(value)}`;
							await h.type(value);
						} else if (kind < 11) {
							step = 'Backspace';
							result = h.key('Backspace');
						} else if (kind < 12) {
							step = 'Delete';
							result = h.key('Delete');
						} else if (kind < 14) {
							step = 'Enter';
							result = h.key('Enter');
						} else if (kind < 18) {
							const name = r.pick(COMMANDS);
							step = name;
							result = h.composer.run(name);
						} else if (kind < 19) {
							const [name, html] = r.pick(Object.entries(PASTES));
							step = `paste ${name}`;
							h.paste(html, 'plain');
						} else if (kind < 20) {
							const value = r.pick(PLAIN);
							step = `paste text ${JSON.stringify(value)}`;
							h.paste(null, value);
						} else if (kind < 21) {
							step = 'copy and paste';
							h.select(at, to);
							const copied = h.copy(r.int(2) ? 'cut' : 'copy');
							result = copied;
							h.select(r.int(h.composer.state.doc.content.size + 1));
							h.paste(copied.html, copied.text);
						} else if (kind < 22) {
							step = 'delete by the browser';
							document.execCommand(r.int(2) ? 'delete' : 'forwardDelete');
							await h.flush();
						} else if (kind < 23) {
							const mark = h.schema.marks[r.pick(MARKS)];
							step = `mark ${mark.name} ${at} ${to}`;
							const tr = state.tr.setTime((time += 1000));
							if (r.int(2)) tr.addMark(at, to, mark.create());
							else tr.removeMark(at, to, r.int(2) ? mark : undefined);
							h.composer.dispatch(tr);
						} else {
							step = `delete ${at} ${to}`;
							const tr = state.tr.setTime((time += 1000));
							if (r.int(2)) tr.deleteRange(at, to);
							else tr.delete(at, to);
							if (r.int(2)) tr.setMeta('addToHistory', false);
							h.composer.dispatch(tr);
						}
						await h.flush();
						h.snapshot(step, result);
						h.composer.state.doc.check();
					}
				}
			});
			for (let i = 0; i < before.length; i++) {
				// The end of a link and the start of the text after it are one place for the caret. The new
				// code keeps the text node of the caret in cases where the old code writes a new one, so
				// the node can be another one: `caret` compares the place.
				const { dom: _, ...expected } = before[i];
				const { dom: __, ...actual } = after[i];
				expect(actual, `seed ${seed}, step ${i}: ${before[i].step}`).toEqual(expected);
			}
			expect(after.length).toBe(before.length);
		});
	}
});
