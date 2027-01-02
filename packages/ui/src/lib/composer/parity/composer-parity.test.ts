/**
 * The differential suite of the composer: each scene runs on the engine of the package and on the
 * frozen copy of the composer that uses the removed packages, and both must record the same
 * document, selection, HTML, DOM selection, text and `onValueChange` calls after each step.
 */
import { describe, expect, it } from 'vitest';
import { RICH, both, br, doc, image, link, mention, node, p, text, type Scene } from './harness.js';
import { PASTES, PLAIN } from './pastes.js';

const MAC = /Mac|iP(hone|[oa]d)/.test(navigator.platform);
const mod = MAC ? { metaKey: true } : { ctrlKey: true };

function same(scene: Scene) {
	it(scene.name, { timeout: 60_000 }, async () => {
		const { before, after } = await both(scene);
		expect(after.length).toBe(before.length);
		for (let i = 0; i < before.length; i++) {
			expect(after[i], `step ${i}: ${before[i].step}`).toEqual(before[i]);
		}
	});
}

const PLACES = {
	'plain text': 4,
	'the start of the document': 1,
	'the start of bold': 7,
	'the end of bold': 11,
	'the end of the first block': 24,
	'after a link': 32,
	'inside code': 40,
	'before a chip': 47,
	'after a chip': 48,
	'a quote': 60,
	'the start of a quote': 57,
	'a list item': 82,
	'the start of a list item': 88,
	'the end of a list item': 84,
	'an ordered item': 98,
	'a nested item': 108,
	'a code block': 124,
	'after a line break': 142,
	'the empty last block': 193
};

describe('typing', () => {
	for (const [name, pos] of Object.entries(PLACES)) {
		same({
			name: `text in ${name}`,
			value: RICH,
			run: async (h) => {
				h.focus();
				h.select(pos);
				h.snapshot('select');
				for (const char of ['x', ' ', 'y', 'é']) {
					await h.type(char);
					h.snapshot(`type ${char}`);
				}
			}
		});
		same({
			name: `the editing keys in ${name}`,
			value: RICH,
			run: async (h) => {
				h.focus();
				for (const [key, init] of [
					['Backspace'],
					['Delete'],
					['Enter'],
					['Enter'],
					['Backspace'],
					['Enter', { shiftKey: true }],
					['Backspace', mod],
					['Delete', mod],
					['ArrowLeft'],
					['ArrowRight'],
					['ArrowLeft', { shiftKey: true }],
					['ArrowUp'],
					['ArrowDown'],
					['Escape'],
					[']', mod],
					['[', mod]
				] as [string, KeyboardEventInit?][]) {
					h.select(Math.min(pos, h.composer.state.doc.content.size));
					h.snapshot(`${key} result`, h.key(key, init));
				}
			}
		});
	}

	same({
		name: 'over a selection of each kind',
		value: RICH,
		run: async (h) => {
			h.focus();
			for (const [from, to] of [
				[2, 5],
				[4, 9],
				[8, 60],
				[62, 92],
				[1, 100],
				[50, 54]
			]) {
				h.select(from, to);
				await h.type('z');
				h.snapshot(`type over ${from}-${to}`);
				h.composer.run('undo');
				h.snapshot('undo');
				h.select(to, from);
				h.snapshot('key', h.key('Backspace'));
				h.composer.run('undo');
				h.select(from, to);
				h.key('Enter');
				h.snapshot('enter');
				h.composer.run('undo');
			}
		}
	});

	same({
		name: 'the same character over itself',
		value: doc(p('aaa bbb')),
		run: async (h) => {
			h.focus();
			h.select(2, 3);
			await h.type('a');
			h.snapshot('typed');
			h.select(1, 4);
			await h.type('a');
		}
	});

	same({
		name: 'Markdown shortcuts and their undo',
		value: doc(p()),
		run: async (h) => {
			h.focus();
			for (const value of [
				'**bold** x',
				'*it* y',
				'~~no~~ z',
				'`code` w',
				'- item',
				'1. first',
				'7. seventh',
				'> quote',
				'```'
			]) {
				h.composer.clear();
				await h.type(value);
				h.snapshot(value);
				h.key('Backspace');
				h.snapshot('backspace');
				h.composer.run('undo');
				h.snapshot('undo');
			}
		}
	});

	same({
		name: 'stored marks',
		value: doc(p('ab')),
		run: async (h) => {
			h.focus();
			h.select(2);
			h.key('b', mod);
			h.snapshot('bold');
			await h.type('X');
			h.snapshot('typed');
			h.key('b', mod);
			h.key('i', mod);
			await h.type('Y');
			h.snapshot('typed again');
			h.key('Enter');
			await h.type('Z');
		}
	});
});

describe('keys of the real browser', () => {
	same({
		name: 'words, arrows and deletes',
		value: RICH,
		run: async (h) => {
			h.focus();
			h.select(12);
			for (const keys of [
				'hello',
				'{ArrowLeft}{ArrowLeft}',
				'{Backspace}',
				'{Delete}',
				'{Home}',
				'Q',
				'{End}',
				'W',
				'{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}',
				'k',
				'{Enter}',
				'new',
				'{ArrowUp}',
				'{ArrowDown}',
				'{Backspace}',
				'{Backspace}',
				'{Backspace}',
				'{Backspace}'
			]) {
				await h.press(keys);
				// On Android the editor looks at the result of a delete after 50 ms.
				await h.wait(/Android/.test(navigator.userAgent) ? 80 : 20);
				h.snapshot(keys);
			}
		}
	});

	same({
		name: 'over chips, images and line breaks',
		value: doc(
			p('a', mention('Ada'), mention('Bob'), 'b'),
			p(image, 'c', br, 'd'),
			p(mention('X'))
		),
		run: async (h) => {
			h.focus();
			h.select(1);
			for (let i = 0; i < 12; i++) {
				await h.press('{ArrowRight}');
				await h.wait(20);
				h.snapshot(`right ${i}`);
			}
			for (let i = 0; i < 12; i++) {
				await h.press('{ArrowLeft}');
				await h.wait(20);
				h.snapshot(`left ${i}`);
			}
			for (let i = 0; i < 6; i++) {
				await h.press('{Shift>}{ArrowRight}{/Shift}');
				await h.wait(20);
				h.snapshot(`extend ${i}`);
			}
			await h.press('{Delete}');
			await h.wait(20);
		}
	});

	for (const dir of ['ltr', 'rtl']) {
		same({
			name: `mixed directions in a ${dir} editor`,
			value: doc(p('שלום abc עולם'), p('abc שלום def')),
			options: { dir },
			run: async (h) => {
				h.focus();
				h.select(5);
				for (const keys of [
					'{ArrowLeft}',
					'{ArrowRight}',
					'x',
					'{Backspace}',
					'ש',
					'{Delete}',
					'{ArrowDown}',
					'{Home}',
					'{End}',
					'{Enter}'
				]) {
					await h.press(keys);
					await h.wait(20);
					h.snapshot(keys);
				}
			}
		});
	}

	same({
		name: 'grapheme deletion',
		value: doc(p('a👩‍👩‍👧👍🏽é🇨🇴b')),
		run: async (h) => {
			h.focus();
			h.select(h.composer.state.doc.content.size - 1);
			for (let i = 0; i < 6; i++) {
				await h.press('{Backspace}');
				await h.wait(20);
				h.snapshot(`backspace ${i}`);
			}
		}
	});
});

describe('selection', () => {
	same({
		name: 'each position of the document',
		value: RICH,
		run: (h) => {
			h.focus();
			const { size } = h.composer.state.doc.content;
			for (let pos = 0; pos <= size; pos++) {
				h.select(pos);
				h.snapshot(`at ${pos}`, [
					h.view.domAtPos(pos).offset,
					h.view.domAtPos(pos, 1).offset,
					h.view.domAtPos(pos, -1).offset,
					JSON.stringify(h.view.coordsAtPos(pos)),
					JSON.stringify(h.view.coordsAtPos(pos, -1)),
					h.view.endOfTextblock('forward'),
					h.view.endOfTextblock('backward'),
					h.view.endOfTextblock('up'),
					h.view.endOfTextblock('down')
				]);
			}
		}
	});
	same({
		name: 'each DOM position, read by the editor',
		value: RICH,
		run: async (h) => {
			h.focus();
			const nodes: Node[] = [h.element];
			const walker = document.createTreeWalker(h.element);
			while (walker.nextNode()) nodes.push(walker.currentNode);
			for (const [i, item] of nodes.entries()) {
				const length = item.nodeType === 3 ? item.nodeValue!.length : item.childNodes.length;
				for (let offset = 0; offset <= length; offset += Math.max(1, Math.floor(length / 3))) {
					h.snapshot(`node ${i} at ${offset}`, [
						h.view.posAtDOM(item, offset),
						h.view.posAtDOM(item, offset, -1),
						h.view.posAtDOM(item, offset, 1)
					]);
					getSelection()!.collapse(item, offset);
					document.dispatchEvent(new Event('selectionchange'));
					h.snapshot(`selected ${i} at ${offset}`);
				}
			}
		}
	});
	same({
		name: 'node and whole selections',
		value: RICH,
		run: async (h) => {
			h.focus();
			h.key('a', mod);
			h.snapshot('all');
			h.key('ArrowLeft');
			h.snapshot('left');
			for (const pos of [0, 47, 55, 79, 141]) {
				h.select(pos, pos, 'node');
				h.snapshot(`node ${pos}`);
				h.key('ArrowDown');
				h.snapshot('down');
			}
			h.key('a', mod);
			await h.type('x');
			h.snapshot('typed over all');
			h.composer.run('undo');
			h.snapshot('undo');
			h.key('a', mod);
			h.key('Backspace');
		}
	});
	same({
		name: 'points of the screen',
		value: RICH,
		run: (h) => {
			const box = h.element.getBoundingClientRect();
			for (let y = -4; y < box.height + 8; y += 9) {
				for (let x = -6; x < 420; x += 37) {
					h.snapshot(`${x},${y}`, h.view.posAtCoords({ left: box.left + x, top: box.top + y }));
				}
			}
		}
	});
	same({
		name: 'mouse presses',
		value: RICH,
		run: async (h) => {
			const box = h.element.getBoundingClientRect();
			const fire = (type: string, x: number, y: number, detail = 1) =>
				(document.elementFromPoint(box.left + x, box.top + y) ?? h.element).dispatchEvent(
					new MouseEvent(type, {
						clientX: box.left + x,
						clientY: box.top + y,
						detail,
						bubbles: true,
						cancelable: true,
						button: 0,
						buttons: type === 'mouseup' ? 0 : 1
					})
				);
			for (const [x, y] of [
				[30, 10],
				[60, 30],
				[45, 50],
				[70, 70],
				[90, 130]
			]) {
				for (const clicks of [1, 2, 3]) {
					h.wait(0);
					for (let i = 1; i <= clicks; i++) {
						fire('mousedown', x, y, i);
						fire('mouseup', x, y, i);
						fire('click', x, y, i);
					}
					h.snapshot(`${clicks} clicks at ${x},${y}`);
					await h.wait(520);
				}
				fire('mousedown', x, y);
				fire('mousemove', x + 60, y + 25);
				h.snapshot('drag');
				fire('mouseup', x + 60, y + 25);
				h.snapshot('drag end');
				await h.wait(520);
			}
		}
	});
});

describe('clipboard', () => {
	const places: [string, number, number][] = [
		['a paragraph', 4, 4],
		['a selection over blocks', 8, 40],
		['a list item', 82, 82],
		['a code block', 124, 124],
		['the empty last block', 193, 193]
	];
	for (const [name, html] of Object.entries(PASTES)) {
		same({
			name: `HTML: ${name}`,
			value: RICH,
			run: async (h) => {
				h.focus();
				for (const [place, from, to] of places) {
					h.select(from, Math.min(to, h.composer.state.doc.content.size));
					h.snapshot(`in ${place}`, h.paste(html, 'plain copy'));
					h.composer.run('undo');
					h.snapshot('undo');
				}
				expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
				expect(
					h.element.querySelector('script, iframe, object, svg, style, [onclick], [onerror]')
				).toBe(null);
			}
		});
	}
	for (const value of PLAIN) {
		same({
			name: `plain text: ${JSON.stringify(value)}`,
			value: RICH,
			run: (h) => {
				h.focus();
				for (const [place, from, to] of places) {
					h.select(from, Math.min(to, h.composer.state.doc.content.size));
					h.snapshot(`in ${place}`, h.paste(null, value));
					h.composer.run('undo');
				}
				h.key('v', { ...mod, shiftKey: true });
				h.select(4);
				h.paste('<b>rich</b>', value);
			}
		});
	}
	same({
		name: 'copy and cut, and a paste of the result',
		value: RICH,
		run: (h) => {
			h.focus();
			for (const [from, to] of [
				[2, 5],
				[8, 10],
				[4, 20],
				[6, 60],
				[50, 54],
				[63, 80],
				[84, 95],
				[92, 118],
				[120, 128],
				[1, 170]
			]) {
				h.select(from, to);
				const copied = h.copy();
				h.snapshot(`copy ${from}-${to}`, copied);
				h.select(15);
				h.paste(copied.html, copied.text);
				h.snapshot('paste');
				h.composer.run('undo');
				h.select(from, to);
				h.snapshot('cut', h.copy('cut'));
				h.composer.run('undo');
			}
			h.key('a', mod);
			h.snapshot('copy all', h.copy());
		}
	});
	same({
		name: 'a paste cut to maxLength',
		value: doc(p('12345')),
		options: { maxLength: 12 },
		run: async (h) => {
			h.focus();
			h.select(6);
			h.paste('<p>abc</p><p>defghijkl</p>', '');
			h.snapshot('paste');
			await h.type('zz');
			h.select(2, 4);
			h.paste('<b>qwertyuiop</b>', '');
		}
	});
});

describe('drag and drop', () => {
	for (const copyKey of [false, true]) {
		same({
			name: copyKey ? 'copies with the modifier' : 'moves the selection',
			value: RICH,
			run: async (h) => {
				h.focus();
				h.select(7, 11);
				const at = (pos: number) => h.view.coordsAtPos(pos);
				const fire = (type: string, pos: number, data: DataTransfer) => {
					const { left, top } = at(pos);
					const event = new DragEvent(type, {
						clientX: left,
						clientY: top + 5,
						dataTransfer: data,
						bubbles: true,
						cancelable: true,
						ctrlKey: copyKey && !MAC,
						altKey: copyKey && MAC
					});
					if (event.dataTransfer !== data) {
						Object.defineProperty(event, 'dataTransfer', { value: data });
					}
					h.element.dispatchEvent(event);
				};
				const data = new DataTransfer();
				fire('dragstart', 8, data);
				h.snapshot('start', data.getData('text/html'));
				fire('dragover', 40, data);
				fire('drop', 40, data);
				h.snapshot('drop');
				fire('dragend', 40, data);
				await h.wait(60);
				h.composer.run('undo');
				h.snapshot('undo');
				const other = new DataTransfer();
				other.setData('text/html', '<ul><li>from <b>outside</b></li></ul>');
				fire('drop', 65, other);
			}
		});
	}
});

describe('changes of the DOM by the browser or an extension', () => {
	const cases: [string, (h: Parameters<Scene['run']>[0]) => void][] = [
		['a new text', (h) => (h.textNode('Hello').nodeValue = 'Hullo there ')],
		['a text of another block', (h) => (h.textNode('second').nodeValue = 'seconds')],
		['a text in bold', (h) => (h.textNode('bold').nodeValue = 'bolder')],
		['a text in a list', (h) => (h.textNode('nested').nodeValue = 'nest')],
		['a text in code', (h) => (h.textNode('let a').nodeValue = 'let a = 2;\nlet b;')],
		[
			'two texts',
			(h) => {
				h.textNode('Hello').nodeValue = 'Bye ';
				h.textNode(' end').nodeValue = ' fin';
			}
		],
		[
			'two blocks',
			(h) => {
				h.textNode('Hello').nodeValue = 'Bye ';
				h.textNode('two').nodeValue = 'deux';
			}
		],
		['an empty text', (h) => (h.textNode('second').nodeValue = '')],
		['a removed text', (h) => h.textNode('second').remove()],
		['a split text', (h) => void h.textNode('Hello').splitText(3)],
		[
			'a wrapped text',
			(h) => {
				const target = h.textNode('Hello');
				const wrap = document.createElement('strong');
				target.replaceWith(wrap);
				wrap.append(target);
			}
		],
		[
			'an unwrapped mark',
			(h) => {
				const strong = h.element.querySelector('strong')!;
				strong.replaceWith(...strong.childNodes);
			}
		],
		[
			'a font tag, as a translation makes',
			(h) => {
				const target = h.textNode('Hello');
				const wrap = document.createElement('font');
				wrap.innerHTML = '<font>Hola </font>';
				target.replaceWith(wrap);
			}
		],
		[
			'a new block',
			(h) => {
				const block = document.createElement('p');
				block.textContent = 'added';
				h.element.children[1].after(block);
			}
		],
		[
			'a block in a div',
			(h) => {
				const block = document.createElement('div');
				block.innerHTML = 'in <b>div</b>';
				h.element.prepend(block);
			}
		],
		['a removed block', (h) => h.element.children[1].remove()],
		['a removed list item', (h) => h.element.querySelector('li')!.remove()],
		['moved blocks', (h) => h.element.append(h.element.children[0])],
		[
			'joined blocks',
			(h) => {
				const [first, second] = h.element.children;
				first.append(...second.childNodes);
				second.remove();
			}
		],
		[
			'a split block',
			(h) => {
				const first = h.element.children[0];
				const clone = first.cloneNode(false) as Element;
				clone.append(...[...first.childNodes].slice(1));
				first.after(clone);
			}
		],
		['a removed chip', (h) => h.element.querySelector('[data-mention-token]')!.remove()],
		[
			'a text in a chip',
			(h) => {
				h.element.querySelector('[data-mention-token]')!.firstChild!.nodeValue = '@Eve';
			}
		],
		['an attribute', (h) => h.element.children[0].setAttribute('data-gramm', 'true')],
		['a class on a mark', (h) => (h.element.querySelector('strong')!.className = 'x')],
		['a removed line break', (h) => h.element.querySelector('p > br')!.remove()],
		['an added line break', (h) => h.textNode('Hello').after(document.createElement('br'))],
		[
			'an extension element',
			(h) => {
				const extra = document.createElement('grammarly-extension');
				extra.contentEditable = 'false';
				h.element.append(extra);
			}
		],
		['no content', (h) => (h.element.innerHTML = '')],
		[
			'script in the DOM',
			(h) => {
				const target = document.createElement('p');
				target.innerHTML = 'x<a href="javascript:1">y</a><script>1<' + '/script>';
				h.element.children[0].after(target);
			}
		]
	];
	for (const [name, change] of cases) {
		for (const focused of [true, false]) {
			same({
				name: `${name}, ${focused ? 'with the caret in the block' : 'with no focus'}`,
				value: RICH,
				run: async (h) => {
					if (focused) {
						h.focus();
						h.select(4);
					}
					change(h);
					await h.flush();
					await h.wait(5);
					h.snapshot('changed');
					h.composer.run('undo');
					h.snapshot('undo');
				}
			});
		}
	}
	same({
		name: 'a spelling correction',
		value: doc(p('I amm ', text('verry', 'bold'), ' happy')),
		run: async (h) => {
			h.focus();
			h.select(3, 6);
			document.execCommand('insertText', false, 'am');
			await h.flush();
			h.snapshot('first word');
			h.select(6, 11);
			document.execCommand('insertText', false, 'very');
			await h.flush();
		}
	});
	for (const command of [
		'delete',
		'forwardDelete',
		'insertParagraph',
		'insertLineBreak',
		'insertHTML',
		'bold',
		'insertUnorderedList'
	]) {
		same({
			name: `the browser command ${command}`,
			value: RICH,
			run: async (h) => {
				h.focus();
				for (const [from, to] of [
					[4, 4],
					[7, 7],
					[31, 31],
					[54, 54],
					[3, 9],
					[20, 40]
				]) {
					h.select(from, to);
					document.execCommand(command, false, command === 'insertHTML' ? '<i>in</i>' : undefined);
					await h.flush();
					await h.wait(5);
					h.snapshot(`${from}-${to}`);
					h.composer.run('undo');
				}
			}
		});
	}
});

/**
 * An input method, made by hand: the events of a composition and the changes that the browser
 * makes to the text. Chromium also runs `composer-ime-parity`, with the real input method path.
 */
describe('composition', () => {
	const compose = async (
		h: Parameters<Scene['run']>[0],
		steps: string[],
		commit = steps[steps.length - 1]
	) => {
		const event = (type: string, data = '') =>
			h.element.dispatchEvent(new CompositionEvent(type, { data, bubbles: true }));
		event('compositionstart');
		const selection = getSelection()!;
		let target = selection.anchorNode!;
		let offset = selection.anchorOffset;
		if (target.nodeType !== 3) {
			const created = document.createTextNode('');
			target.insertBefore(created, target.childNodes[offset] ?? null);
			target = created;
			offset = 0;
		}
		let length = 0;
		for (const step of commit === steps[steps.length - 1] ? steps : [...steps, commit]) {
			event('compositionupdate', step);
			(target as Text).replaceData(offset, length, step);
			length = step.length;
			selection.collapse(target, offset + length);
			h.element.dispatchEvent(
				new InputEvent('input', { inputType: 'insertCompositionText', data: step, bubbles: true })
			);
			await h.flush();
			h.snapshot(`compose ${step}`);
		}
		event('compositionend', commit);
		await h.wait(40);
		h.snapshot('commit');
	};
	const inputs: [string, string[], string?][] = [
		['Chinese', ['n', 'ni', 'ni h', 'ni hao'], '你好'],
		['Japanese', ['k', 'か', 'かn', 'かん', 'かんじ'], '漢字'],
		['Korean', ['ㅎ', '하', '한']],
		['a dead key', ['´'], 'é'],
		['a canceled one', ['a', 'ab'], '']
	];
	for (const [name, steps, commit] of inputs) {
		for (const [place, pos] of Object.entries({
			'plain text': 4,
			'the start of bold': 7,
			'the end of bold': 11,
			'after a link': 32,
			'after a chip': 48,
			'a list item': 82,
			'the empty block': -1
		})) {
			same({
				name: `${name} in ${place}`,
				value: RICH,
				run: async (h) => {
					h.focus();
					h.select(pos < 0 ? h.composer.state.doc.content.size - 1 : pos);
					await compose(h, steps, commit);
					await h.type('.');
					h.snapshot('typed after');
					h.composer.run('undo');
				}
			});
		}
	}
	same({
		name: 'with a stored mark',
		value: doc(p('ab')),
		run: async (h) => {
			h.focus();
			h.select(2);
			h.key('b', mod);
			await compose(h, ['n', 'ni'], '你');
		}
	});
	same({
		name: 'over a selection',
		value: RICH,
		run: async (h) => {
			h.focus();
			h.select(3, 9);
			getSelection()!.getRangeAt(0).deleteContents();
			await compose(h, ['k', 'か']);
		}
	});
	same({
		name: 'with a change of the document in the middle',
		value: RICH,
		run: async (h) => {
			h.focus();
			h.select(4);
			h.element.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
			const target = getSelection()!.anchorNode as Text;
			target.insertData(3, 'に');
			getSelection()!.collapse(target, 4);
			await h.flush();
			h.snapshot('composing');
			h.composer.dispatch(h.composer.state.tr.insertText('REMOTE ', 32));
			h.snapshot('another block');
			h.composer.dispatch(h.composer.state.tr.insertText('X', 1));
			h.snapshot('the same block');
			h.element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
			await h.wait(40);
		}
	});
	same({
		name: 'Markdown shortcut from a composition',
		value: doc(p('*bold')),
		run: async (h) => {
			h.focus();
			h.select(6);
			await compose(h, ['*']);
		}
	});
});

describe('history', () => {
	same({
		name: 'groups by time and by place',
		value: doc(p('one two'), p('three')),
		run: async (h) => {
			h.focus();
			h.select(4);
			await h.type('abc');
			await h.wait(560);
			await h.type('def');
			h.select(12);
			await h.type('g');
			h.key('b', mod);
			await h.type('h');
			for (let i = 0; i < 6; i++) {
				h.snapshot(`undo ${i}`, h.composer.run('undo'));
			}
			for (let i = 0; i < 6; i++) {
				h.snapshot(`redo ${i}`, h.composer.run('redo'));
			}
			h.composer.run('undo');
			await h.type('new');
			h.snapshot('redo after a change', h.composer.run('redo'));
		}
	});
	same({
		name: 'after a change that is not in the history',
		value: doc(p('one two'), p('three')),
		run: async (h) => {
			h.focus();
			h.select(4);
			await h.type('abc');
			const { state } = h.composer;
			h.composer.dispatch(state.tr.insertText('ZZ', 1).setMeta('addToHistory', false));
			h.snapshot('external');
			h.composer.run('undo');
			h.snapshot('undo');
			h.composer.run('redo');
			h.snapshot('redo');
			h.composer.setValue(doc(p('all new')));
			h.snapshot('new value');
			h.composer.run('undo');
			h.snapshot('undo');
			h.composer.run('redo');
		}
	});
	same({
		name: 'more events than the depth',
		value: doc(p()),
		run: async (h) => {
			h.focus();
			for (let i = 0; i < 130; i++) {
				h.composer.dispatch(h.composer.state.tr.insertText(`${i % 10}`, 1).setTime(i * 1000 + 1));
			}
			let count = 0;
			while (h.composer.run('undo')) count++;
			h.snapshot('all undone', count);
			count = 0;
			while (h.composer.run('redo')) count++;
			h.snapshot('all redone', count);
		}
	});
	same({
		name: 'the undo of the browser menu',
		value: doc(p('abc')),
		run: async (h) => {
			h.focus();
			h.select(4);
			await h.type('d');
			for (const inputType of ['historyUndo', 'historyRedo']) {
				h.element.dispatchEvent(
					new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true })
				);
				h.snapshot(inputType);
			}
		}
	});
});

describe('the composer', () => {
	const names = [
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
		'liftListItem'
	] as const;
	for (const name of names) {
		same({
			name: `the command ${name}`,
			value: RICH,
			run: (h) => {
				h.focus();
				for (const [from, to] of [
					[4, 4],
					[7, 11],
					[3, 28],
					[4, 40],
					[30, 30],
					[63, 72],
					[82, 90],
					[82, 82],
					[104, 116],
					[108, 108],
					[124, 126],
					[1, 175]
				]) {
					h.select(from, to);
					const state = [h.composer.can(name), h.composer.isActive(name), h.composer.link];
					h.snapshot(`${from}-${to}`, [state, h.composer.run(name)]);
					h.composer.run(name);
					h.snapshot('again');
					h.composer.run('undo');
					h.composer.run('undo');
					h.snapshot('undo');
				}
				h.composer.dispatch(
					h.composer.state.tr.setSelection(
						new h.engine.selection.AllSelection(h.composer.state.doc)
					)
				);
				h.snapshot('over all', h.composer.run(name));
			}
		});
	}
	same({
		name: 'links, images, text and ranges',
		value: RICH,
		run: (h) => {
			h.focus();
			const c = h.composer;
			h.select(3, 9);
			h.snapshot('set', c.setLink('https://example.com/x'));
			h.snapshot('unsafe', c.setLink('javascript:alert(1)'));
			h.select(5);
			h.snapshot('change', c.setLink('/y', { text: 'changed', title: 't' }));
			h.snapshot('remove', c.removeLink());
			h.select(20);
			h.snapshot('insert', c.setLink('https://example.com/new'));
			h.snapshot('email', c.setLink('ana@clinica.ar'));
			h.snapshot('image', c.insertImage({ src: 'https://example.com/i.png', alt: 'i' }));
			h.snapshot('unsafe image', c.insertImage({ src: 'javascript:1' }));
			h.snapshot('text', c.insertText('inserted'));
			h.snapshot('range', c.replaceRange(2, 5, mention('Zed')));
			h.snapshot('before', [c.textBeforeCaret(), c.caretRect(), c.characterCount]);
			h.key('a', mod);
			h.snapshot('link all', c.setLink('https://example.com/all'));
			c.clear();
			h.snapshot('clear', c.isEmpty);
			c.run('undo');
		}
	});
	same({
		name: 'blank documents, bare domains and what stops a send',
		value: doc(p('   '), p(br), p()),
		options: {
			onSubmit: () => {},
			upload: (file: File) =>
				file.name === 'bad.png' ? Promise.reject(new Error('no')) : new Promise<string>(() => {})
		},
		run: async (h) => {
			h.focus();
			const c = h.composer;
			// The send of an empty message is different: see `expected-differences.test.ts`.
			h.snapshot('blank', c.isEmpty);
			c.clear();
			h.snapshot('cleared', c.isEmpty);
			c.replaceRange(1, 1, mention('Ada'));
			h.snapshot('a chip is content', [c.isEmpty, c.submit()]);
			c.insertText('docs');
			h.key('a', mod);
			for (const href of [
				'example.com/a',
				'clinica.ar',
				'ana@clinica.ar',
				'readme.md',
				'/a',
				'javascript:alert(1)//example.com'
			])
				h.snapshot(href, [c.setLink(href), c.link.href]);
			c.clear();
			c.uploadFiles([new File(['x'], 'slow.png', { type: 'image/png' })]);
			h.snapshot('an upload runs', [c.isEmpty, c.uploading, c.failed, c.submit()]);
			c.removeAttachment(c.attachments[0].id);
			c.uploadFiles([new File(['x'], 'bad.png', { type: 'image/png' })]);
			await new Promise((resolve) => setTimeout(resolve, 20));
			h.snapshot('an upload failed', [c.isEmpty, c.uploading, c.failed, c.submit()]);
		}
	});
	same({
		name: 'a chip with its own content',
		value: doc(p('a ', mention('Ada'), ' b ', mention('Bob')), p(mention('Eve'))),
		options: { chips: true },
		run: async (h) => {
			h.focus();
			h.select(3);
			await h.type('x');
			h.snapshot('typed');
			h.select(5);
			h.snapshot('backspace', h.key('Backspace'));
			h.key('Backspace');
			h.snapshot('backspace');
			h.element.querySelector('[data-mention-token] b')!.textContent = 'changed by the app';
			await h.flush();
		}
	});
	same({
		name: 'an editor that is not editable',
		value: RICH,
		options: { readonly: true },
		run: async (h) => {
			h.focus();
			h.snapshot('key', h.key('Enter'));
			h.paste('<p>x</p>', 'x');
			h.textNode('Hello').nodeValue = 'changed';
			await h.flush();
			h.select(3, 9);
			h.snapshot('copy', h.copy());
		}
	});
	same({
		name: 'a placeholder',
		value: doc(p()),
		options: { placeholder: 'Write…' },
		run: async (h) => {
			h.focus();
			await h.type('a');
			h.snapshot('typed');
			h.key('Backspace');
			document.execCommand('delete');
			await h.flush();
		}
	});
	same({
		name: 'a long document',
		value: doc(...Array.from({ length: 400 }, (_, i) => p(`paragraph ${i} `, text('b', 'bold')))),
		run: async (h) => {
			h.focus();
			h.select(3000);
			await h.type('abc');
			h.snapshot('typed');
			h.key('Enter');
			h.snapshot('enter');
			h.select(200, 4000);
			h.composer.run('italic');
			h.snapshot('italic');
			h.key('Backspace');
			h.snapshot('deleted');
			h.composer.run('undo');
			h.composer.run('undo');
			h.snapshot('undo');
			h.key('a', mod);
			h.key('Backspace');
			h.snapshot('all deleted');
			h.composer.run('undo');
		}
	});
	same({
		name: 'a node with a wrong neighbour',
		value: doc(
			node('bulletList', node('listItem', p('a'))),
			node('bulletList', node('listItem', p('b')))
		),
		run: (h) => {
			h.focus();
			for (const pos of [3, 10]) {
				for (const key of ['Delete', 'Backspace', 'Enter']) {
					h.select(Math.min(pos, h.composer.state.doc.content.size));
					h.snapshot(`${key} at ${pos}`, h.key(key));
				}
			}
			h.composer.insertText('x');
			h.composer.setLink(String(link('/a').attrs.href));
		}
	});
});
