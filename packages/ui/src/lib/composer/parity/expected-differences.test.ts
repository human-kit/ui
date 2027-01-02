import { describe, expect, it } from 'vitest';
import { closeHistory } from 'prosemirror-history';
import { fromHTML } from '../html.js';
import { own, reference, type Engine } from './engines.js';
import { doc, node, p, play, text, type Harness, type Scene } from './harness.js';

/**
 * The bugs of the old editor that the new one does not have. All other files of this folder assert
 * that the two are the same. Each test here asserts what both do, so a change of either is seen.
 */

/** What `read` gives at the end of the scene, on the old editor and on the new one. */
async function results<T>(
	value: Scene['value'],
	run: (h: Harness) => Promise<T> | T,
	options: Scene['options'] = {}
): Promise<{ before: T; after: T }> {
	const on = async (engine: Engine) => {
		let result!: T;
		await play(engine, {
			name: 'scene',
			value,
			options,
			run: async (h) => {
				h.focus();
				result = await run(h);
			}
		});
		return result;
	};
	return { before: await on(reference), after: await on(own) };
}

/** The text of each block, and the names of the blocks. */
const blocks = (h: Harness) => {
	const found: string[] = [];
	h.composer.state.doc.descendants((item) => {
		if (item.isTextblock) found.push(`${item.type.name}: ${item.textContent}`);
	});
	return found;
};

describe('ArrowDown at the end of a code block', () => {
	const code = (...after: Parameters<typeof doc>) =>
		doc(p('a'), node('codeBlock', text('one\ntwo')), ...after);
	const press = (value: Scene['value'], back: number, keys: string) =>
		results(
			value,
			async (h) => {
				h.select(h.composer.state.doc.content.size - back);
				await h.press(keys);
				await h.wait(20);
				await h.type('x');
				return blocks(h);
			},
			{ submitOn: 'enter', onSubmit: () => {} }
		);

	it('goes to a new paragraph when nothing is after the block', async () => {
		for (const back of [1, 3]) {
			const { before, after } = await press(code(), back, '{ArrowDown}');
			expect(before.length).toBe(2);
			expect(after).toEqual(['paragraph: a', 'codeBlock: one\ntwo', 'paragraph: x']);
		}
	});

	it('goes out of a block that is the last one of a quote', async () => {
		const value = doc(node('blockquote', node('codeBlock', text('one'))));
		const { before, after } = await press(value, 2, '{ArrowDown}');
		expect(before).toEqual(['codeBlock: onex']);
		expect(after).toEqual(['codeBlock: one', 'paragraph: x']);
	});

	it('is the same as before on another line, before another block and with a modifier', async () => {
		const other = await press(code(), 6, '{ArrowDown}');
		expect(other.after).toEqual(other.before);
		expect(other.after.length).toBe(2);
		const next = await press(code(p('z')), 4, '{ArrowDown}');
		expect(next.after).toEqual(next.before);
		expect(next.after.length).toBe(3);
		const shift = await press(code(), 1, '{Shift>}{ArrowDown}{/Shift}');
		expect(shift.after).toEqual(shift.before);
	});

	it('undoes in one step', async () => {
		const { after } = await results(code(), async (h) => {
			h.select(h.composer.state.doc.content.size - 1);
			h.key('ArrowDown');
			h.composer.run('undo');
			return blocks(h);
		});
		expect(after).toEqual(['paragraph: a', 'codeBlock: one\ntwo']);
	});
});

describe('the send of an empty message', () => {
	it.each([
		['blank', doc(p('  '), p())],
		['empty', doc(p())]
	])('calls no onSubmit for the %s one, and the send key adds no line', async (_, value) => {
		let calls = 0;
		const { before, after } = await results(
			value,
			async (h) => {
				calls = 0;
				const sent = h.composer.submit();
				await h.press('{Enter}');
				return { sent, calls, blocks: h.composer.state.doc.childCount };
			},
			// On a phone, the Enter of the on-screen keyboard sends only when there is no send button.
			{ submitOn: 'enter', hasSendButton: false, onSubmit: () => calls++ }
		);
		const count = value.content!.length;
		expect(before).toEqual({ sent: true, calls: 2, blocks: count });
		expect(after).toEqual({ sent: false, calls: 0, blocks: count });
	});
});

const TABLES: Record<string, { html: string; before: string[]; after: string[] }> = {
	'the cells of a spreadsheet': {
		html: '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><style>td{color:black}</style></head><body><table><colgroup><col width=80></colgroup><!--StartFragment--><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td style="font-weight:700">B2</td></tr><!--EndFragment--></table></body></html>',
		before: ['paragraph: A1B1A2B2'],
		after: ['paragraph: A1 | B1', 'paragraph: A2 | B2']
	},
	'white space between the tags, as a spreadsheet writes it': {
		html: '<table>\r\n <colgroup></colgroup>\r\n <tr>\r\n  <td>A1</td>\r\n  <td>B1</td>\r\n </tr>\r\n <tr>\r\n  <td>A2</td>\r\n  <td>B2</td>\r\n </tr>\r\n <tr>\r\n  <td>A3</td>\r\n  <td>B3</td>\r\n </tr>\r\n</table>',
		before: ['paragraph: A1B1A2B2A3B3'],
		after: ['paragraph: A1 | B1', 'paragraph: A2 | B2', 'paragraph: A3 | B3']
	},
	'cells with no table around them': {
		html: '<tr><td>x</td><td>y</td></tr>',
		before: ['paragraph: xy'],
		after: ['paragraph: x | y']
	},
	'a header, a caption and empty cells': {
		html: '<table><caption>Title</caption><thead><tr><th>H1</th><th>H2</th><th>H3</th></tr></thead><tbody><tr><td></td><td>b</td><td> </td></tr><tr><td>a</td><td></td><td>c</td></tr><tr><td></td></tr></tbody></table>',
		before: ['paragraph: TitleH1H2H3b ac'],
		after: ['paragraph: Title', 'paragraph: H1 | H2 | H3', 'paragraph: b', 'paragraph: a | | c']
	},
	'a paragraph or lines in each cell': {
		html: '<p>before</p><table><tr><td><p>a</p></td><td><p>b</p><p>c</p></td></tr><tr><td>d<br>e</td><td>f</td></tr></table><p>after</p>',
		before: [
			'paragraph: before',
			'paragraph: a',
			'paragraph: b',
			'paragraph: c',
			'paragraph: d',
			'paragraph: after'
		],
		after: ['paragraph: before', 'paragraph: a | b c', 'paragraph: d e | f', 'paragraph: after']
	},
	'a table inside a table, and a list in a cell': {
		html: '<table><tr><td><table><tr><td>a</td><td>b</td></tr></table></td></tr><tr><td><ul><li>c</li></ul></td><td>d</td></tr></table>',
		before: [],
		after: ['paragraph: a | b', 'paragraph: c', 'paragraph: d']
	}
};

describe('a paste of a table', () => {
	for (const [name, { html, before: old, after: expected }] of Object.entries(TABLES)) {
		it(`keeps the cells and the rows apart: ${name}`, async () => {
			const { before, after } = await results(doc(p()), (h) => {
				h.paste(html, 'plain');
				return blocks(h);
			});
			expect(after).toEqual(expected);
			if (old.length) expect(before).not.toEqual(expected);
			expect(before.join('').replace(/paragraph: /g, '')).not.toContain('|');
		});
	}

	it('keeps the marks of a cell, and the cells in the middle of a text', async () => {
		const { after } = await results(doc(p('12')), (h) => {
			h.select(2);
			h.paste(TABLES['the cells of a spreadsheet'].html);
			return h.element.innerHTML;
		});
		expect(after).toBe('<p>1A1 | B1</p><p>A2 | <strong>B2</strong>2</p>');
	});

	it('reads HTML into a value in the same way', () => {
		const value = fromHTML('<table><tr><td>A1</td><td>B1</td></tr></table>');
		expect(value.content).toEqual([
			{ type: 'paragraph', content: [{ type: 'text', text: 'A1 | B1' }] }
		]);
	});
});

describe('a paste with text and a picture of the text', () => {
	const file = () => new File(['x'], 'image.png', { type: 'image/png' });
	const paste = (html: string, plain = '') => {
		const names: string[] = [];
		const upload = async (image: File) => {
			names.push(image.name);
			return 'https://example.com/a.png';
		};
		return results(
			doc(p()),
			async (h) => {
				names.length = 0;
				h.paste(html, plain, [file()]);
				await h.wait(20);
				return [h.composer.text, names.length];
			},
			{ upload }
		);
	};

	it('keeps the text of a spreadsheet', async () => {
		const { before, after } = await paste(TABLES['the cells of a spreadsheet'].html, 'A1\tB1');
		expect(before).toEqual(['', 1]);
		expect(after).toEqual(['A1 | B1\nA2 | B2', 0]);
	});

	it('still uploads a copied image and a copied file', async () => {
		const image = await paste(
			'<meta charset="utf-8"><img src="https://example.com/x.png" alt="A">'
		);
		expect(image.after).toEqual(['', 1]);
		expect(image.after).toEqual(image.before);
		// A file manager adds the name of the file as text.
		const copied = await paste('', 'image.png');
		expect(copied.after).toEqual(['', 1]);
		expect(copied.after).toEqual(copied.before);
	});
});

describe('the undo of a mention', () => {
	const chip = (h: Harness) => h.element.querySelectorAll('[data-mention-token]').length;
	const insert = (h: Harness) =>
		h.mention.insertToken({
			length: 3,
			token: { trigger: '@', id: '1', label: 'Luis' },
			suffix: ' '
		});

	it('gives back a chip that the user removed at once', async () => {
		const { before, after } = await results(doc(p('hi ')), async (h) => {
			h.select(4);
			await h.type('@Lu');
			await h.wait(700);
			insert(h);
			await h.press('{Backspace}');
			await h.press('{Backspace}');
			await h.flush();
			const log = [[h.composer.text, chip(h)]];
			for (let i = 0; i < 3; i++) {
				h.composer.run('undo');
				log.push([h.composer.text, chip(h)]);
			}
			for (let i = 0; i < 3; i++) h.composer.run('redo');
			return [...log, [h.composer.text, chip(h)]];
		});
		expect(before[1]).toEqual(['hi @Lu', 0]);
		expect(after).toEqual([
			['hi ', 0],
			['hi @Luis ', 1],
			['hi @Lu', 0],
			['hi ', 0],
			['hi ', 0]
		]);
	});

	it('undoes the text after a chip and leaves the chip', async () => {
		const { after } = await results(doc(p('hi ')), async (h) => {
			h.select(4);
			await h.type('@Lu');
			insert(h);
			await h.type('ok');
			h.composer.run('undo');
			return [h.composer.text, chip(h)];
		});
		expect(after).toEqual(['hi @Luis ', 1]);
	});

	it('takes the mark of a plugin that closes an event, as before', async () => {
		const { before, after } = await results(doc(p()), async (h) => {
			await h.type('ab');
			h.composer.dispatch(closeHistory(h.composer.state.tr.insertText('cd') as never) as never);
			h.composer.run('undo');
			return h.composer.text;
		});
		expect(before).toBe('ab');
		expect(after).toBe('ab');
	});
});
