import { describe, expect, it } from 'vitest';
import * as referenceState from 'prosemirror-state';
import * as referenceView from 'prosemirror-view';
import * as ownState from '../../internal/editor/state/index.js';
import * as ownView from '../../internal/editor/view/index.js';
import type { ComposerValue } from '../root/context.svelte.js';
import {
	RICH,
	both,
	br,
	doc,
	mention,
	node,
	p,
	text,
	type Harness,
	type Scene
} from './harness.js';

/**
 * The view and its props are open to the plugins of an application. These scenes give the same
 * plugin to the old packages and to the new code, and compare the calls that it gets.
 */

type Lib = typeof ownState & typeof ownView;
const libOf = (h: Harness): Lib =>
	h.engine.name == 'own'
		? { ...ownState, ...ownView }
		: ({ ...referenceState, ...referenceView } as unknown as Lib);

function same(scene: Scene) {
	it(scene.name, async () => {
		const { before, after } = await both(scene);
		expect(after).toEqual(before);
	});
}

/** A plugin that records the call of each prop, and that can answer. */
function recorder(h: Harness, answers: Record<string, unknown> = {}) {
	const calls: unknown[] = [];
	const names = [
		'handleKeyDown',
		'handleKeyPress',
		'handleTextInput',
		'handleClickOn',
		'handleClick',
		'handleDoubleClickOn',
		'handleDoubleClick',
		'handleTripleClickOn',
		'handleTripleClick',
		'handlePaste',
		'handleDrop',
		'handleScrollToSelection'
	];
	const plain = (value: any) =>
		value && typeof value.toJSON == 'function' && !(value instanceof Event)
			? value.toJSON()
			: value instanceof Event
				? value.type
				: typeof value == 'object' || typeof value == 'function'
					? typeof value
					: value;
	const props = Object.fromEntries(
		names.map((name) => [
			name,
			(_: unknown, ...args: unknown[]) => {
				calls.push([name, ...args.map(plain)]);
				return answers[name] ?? false;
			}
		])
	);
	const { Plugin } = libOf(h);
	h.composer.addPlugins([new Plugin({ props: props as never })]);
	return () => calls.splice(0);
}

const fire = (
	h: Harness,
	type: string,
	x: number,
	y: number,
	init: MouseEventInit = {},
	target: Element | null = document.elementFromPoint(x, y)
) => {
	const event = new MouseEvent(type, {
		bubbles: true,
		cancelable: true,
		clientX: x,
		clientY: y,
		detail: 1,
		...init
	});
	(target && h.element.contains(target) ? target : h.element).dispatchEvent(event);
	return event.defaultPrevented;
};

/** A point in the middle of the character after a position. */
function pointAt(h: Harness, pos: number) {
	const { left, top, bottom } = h.view.coordsAtPos(pos, 1);
	return [left + 2, (top + bottom) / 2] as const;
}

const long = doc(...Array.from({ length: 60 }, (_, i) => p(`Line number ${i}`)));

describe('the pointer', () => {
	for (const count of [1, 2, 3])
		same({
			name: `a click with the count ${count}, on each kind of node`,
			value: RICH,
			run: (h) => {
				h.focus();
				const calls = recorder(h);
				for (const pos of [3, 12, 30, 47, 58, 82, 107, 120, 137, 150, 175, 192])
					for (const init of [{}, { ctrlKey: true }, { ctrlKey: true, metaKey: true }]) {
						const [x, y] = pointAt(h, pos);
						const down = fire(h, 'mousedown', x, y, { ...init, detail: count });
						const up = fire(h, 'mouseup', x, y, { ...init, detail: count });
						h.snapshot(`${pos} ${Object.keys(init)}`, [down, up, calls()]);
					}
			}
		});

	same({
		name: 'a click that a plugin takes',
		value: RICH,
		run: (h) => {
			h.focus();
			for (const name of [
				'handleClickOn',
				'handleClick',
				'handleDoubleClickOn',
				'handleTripleClick'
			]) {
				const calls = recorder(h, { [name]: true });
				for (const detail of [1, 2, 3]) {
					const [x, y] = pointAt(h, 47);
					fire(h, 'mousedown', x, y, { detail });
					fire(h, 'mouseup', x, y, { detail });
					h.snapshot(`${name} ${detail}`, calls());
				}
			}
		}
	});

	for (const count of [1, 2, 3])
		same({
			name: `a drag over the text with the count ${count}`,
			value: RICH,
			run: (h) => {
				h.focus();
				for (const [from, to] of [
					[4, 34],
					[34, 4],
					[60, 45],
					[120, 141],
					[176, 60]
				]) {
					fire(h, 'mousedown', ...pointAt(h, from), { detail: count });
					const middle = pointAt(h, Math.round((from + to) / 2));
					fire(h, 'mousemove', ...middle, { buttons: 1 });
					h.snapshot(`${from} half`);
					fire(h, 'mousemove', ...pointAt(h, to), { buttons: 1 });
					fire(h, 'mouseup', ...pointAt(h, to));
					h.snapshot(`${from} to ${to}`);
				}
			}
		});

	same({
		name: 'a click with Shift, from a text and from a node',
		value: RICH,
		run: (h) => {
			h.focus();
			for (const [from, kind] of [
				[5, 'text'],
				[60, 'text'],
				[47, 'node']
			] as const)
				for (const to of [20, 90]) {
					h.select(from, from, kind);
					fire(h, 'mousedown', ...pointAt(h, to), { shiftKey: true });
					fire(h, 'mouseup', ...pointAt(h, to), { shiftKey: true });
					h.snapshot(`${kind} ${from} to ${to}`);
				}
		}
	});

	same({
		name: 'a drag while the document changes',
		value: RICH,
		run: (h) => {
			h.focus();
			for (const [at, count] of [
				[1, 1],
				[60, 1],
				[29, 1],
				[29, 2]
			]) {
				fire(h, 'mousedown', ...pointAt(h, 30), { detail: count });
				h.composer.dispatch(h.composer.state.tr.insertText('new ', at));
				fire(h, 'mousemove', ...pointAt(h, 50), { buttons: 1 });
				h.snapshot(`change at ${at}`);
				fire(h, 'mouseup', ...pointAt(h, 50));
				h.snapshot(`up after ${at}`);
			}
			fire(h, 'mousedown', ...pointAt(h, 30));
			h.composer.dispatch(h.composer.state.tr.insertText('last ', 1));
			fire(h, 'mouseup', ...pointAt(h, 30));
			h.snapshot('up with no move');
			fire(h, 'mousedown', ...pointAt(h, 30));
			fire(h, 'mousemove', ...pointAt(h, 40), { buttons: 0 });
			h.snapshot('the button is up outside');
			fire(h, 'mousedown', ...pointAt(h, 30), { button: 2 });
			h.snapshot('the other button');
		}
	});

	same({
		name: 'a press on the selection, which can start a drag',
		value: RICH,
		run: (h) => {
			h.focus();
			h.select(3, 14);
			const inText = fire(h, 'mousedown', ...pointAt(h, 6));
			h.snapshot('down on the text', inText);
			fire(h, 'mouseup', ...pointAt(h, 6));
			h.snapshot('up on the text');
			h.select(47, 47, 'node');
			const onChip = fire(h, 'mousedown', ...pointAt(h, 47));
			h.snapshot('down on the chip', onChip);
			fire(h, 'mousemove', pointAt(h, 47)[0] + 30, pointAt(h, 47)[1], { buttons: 1 });
			h.snapshot('move from the chip');
			fire(h, 'mouseup', ...pointAt(h, 50));
			h.snapshot('up');
		}
	});

	same({
		name: 'a press when another control has the focus',
		value: RICH,
		run: async (h) => {
			const input = document.createElement('input');
			document.body.append(input);
			input.focus();
			fire(h, 'mousedown', ...pointAt(h, 12));
			fire(h, 'mouseup', ...pointAt(h, 12));
			await h.wait(30);
			h.snapshot('focus', document.activeElement == h.element);
			input.focus();
			await h.wait(30);
			h.snapshot('blur', h.element.className);
			input.remove();
		}
	});

	same({
		name: 'a tap on a touch screen',
		value: RICH,
		run: async (h) => {
			h.focus();
			const calls = recorder(h);
			const touch = (type: string, points: { clientX: number; clientY: number }[]) => {
				const event = new Event(type, { bubbles: true, cancelable: true });
				Object.defineProperty(event, 'touches', { value: points });
				h.element.dispatchEvent(event);
			};
			for (const pos of [12, 47, 137]) {
				const [clientX, clientY] = pointAt(h, pos);
				touch('touchstart', [{ clientX, clientY }]);
				touch('touchend', []);
				const tap = fire(h, 'mousedown', clientX, clientY);
				h.snapshot(`tap ${pos}`, [tap, calls()]);
				touch('touchstart', [{ clientX, clientY }]);
				touch('touchmove', [{ clientX: clientX + 30, clientY }]);
				const swipe = fire(h, 'mousedown', clientX + 30, clientY);
				h.snapshot(`swipe ${pos}`, [swipe, calls()]);
				touch('touchstart', [{ clientX, clientY }]);
				touch('touchcancel', []);
				fire(h, 'mousedown', clientX, clientY);
				h.snapshot(`cancel ${pos}`, calls());
				touch('touchstart', [
					{ clientX, clientY },
					{ clientX, clientY }
				]);
				fire(h, 'mousedown', clientX, clientY);
				h.snapshot(`two fingers ${pos}`, calls());
				await h.wait(310);
			}
			h.element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
			h.snapshot('menu');
		}
	});
});

describe('the keyboard', () => {
	same({
		name: 'a character over a selection of blocks, of a node and of all',
		value: RICH,
		run: (h) => {
			h.focus();
			const calls = recorder(h);
			const press = (key: string, init: KeyboardEventInit = {}) =>
				!h.element.dispatchEvent(
					new KeyboardEvent('keypress', {
						key,
						charCode: key.charCodeAt(0),
						bubbles: true,
						cancelable: true,
						...init
					})
				);
			h.select(4, 30);
			h.snapshot('two blocks', [press('a'), calls()]);
			h.select(5);
			h.snapshot('a caret', [press('a'), press('b', { ctrlKey: true }), calls()]);
			h.select(30, 30, 'node');
			h.snapshot('a node', [press('c'), calls()]);
			h.select(0, 0, 'all');
			h.snapshot('Enter over all', [press('\r'), calls()]);
			h.snapshot('all', [press('d'), calls()]);
			recorder(h, { handleTextInput: true });
			h.select(0, 0, 'all');
			h.snapshot('a plugin takes the text', press('e'));
			recorder(h, { handleKeyPress: true });
			h.snapshot('a plugin takes the key', press('f'));
		}
	});

	same({
		name: 'arrows at the edge of nodes, with each modifier',
		value: doc(
			p(mention('a'), 'x', mention('b')),
			p('one', br, 'two', br),
			node('codeBlock', text('code')),
			p(mention('c')),
			p()
		),
		run: (h) => {
			h.focus();
			const { size } = h.composer.state.doc.content;
			const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Backspace', 'Delete'];
			const modifiers = [
				{},
				{ shiftKey: true },
				{ ctrlKey: true },
				{ altKey: true },
				{ metaKey: true }
			];
			for (let pos = 1; pos < size; pos++)
				for (const key of keys)
					for (const init of modifiers) {
						h.select(pos);
						const taken = h.key(key, init);
						h.snapshot(`${pos} ${key} ${Object.keys(init)}`, taken);
						if (h.composer.state.doc.content.size != size) h.composer.run('undo');
					}
		}
	});

	same({
		name: 'arrows from a selection of a node',
		value: RICH,
		run: (h) => {
			h.focus();
			const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Escape'];
			for (const pos of [47, 53])
				for (const key of keys)
					for (const init of [{}, { shiftKey: true }, { ctrlKey: true }]) {
						h.select(pos, pos, 'node');
						h.snapshot(`${pos} ${key} ${Object.keys(init)}`, h.key(key, init));
					}
			h.select(3, 20);
			for (const key of keys) h.snapshot(`range ${key}`, h.key(key));
		}
	});
});

describe('the API of the view', () => {
	same({
		name: 'paste and copy with a call',
		value: RICH,
		run: (h) => {
			h.focus();
			h.select(4);
			h.snapshot('HTML', h.view.pasteHTML('<p>one <b>two</b></p><p>three</p>'));
			h.snapshot('text', h.view.pasteText('four\nfive\n\nsix'));
			h.select(6, 30);
			const { dom, text: plain } = h.view.serializeForClipboard(
				h.composer.state.selection.content()
			);
			h.snapshot('copy', [dom.innerHTML, plain]);
			const calls = recorder(h, { handlePaste: true });
			h.snapshot('a plugin takes it', [h.view.pasteHTML('<i>x</i>'), calls()]);
		}
	});

	same({
		name: 'the props that change what goes in and out of the clipboard',
		value: RICH,
		run: (h) => {
			const { Plugin } = libOf(h);
			h.composer.addPlugins([
				new Plugin({
					props: {
						transformPastedHTML: (html) => html.replace('one', 'ONE'),
						transformPastedText: (value) => value.toUpperCase(),
						transformPasted: (slice) => slice,
						transformCopied: (slice) => slice,
						clipboardTextSerializer: (slice) => `[${slice.content.size}]`,
						clipboardTextParser: (value, $context) =>
							$context.parent.type.schema.text(value).type.isText
								? h.composer.state.doc.slice(3, 9)
								: (null as never)
					}
				})
			]);
			h.focus();
			h.select(4, 12);
			h.snapshot('copy', h.copy());
			h.paste('<p>one <b>two</b></p>');
			h.snapshot('HTML');
			h.paste(null, 'plain');
			h.snapshot('text');
		}
	});

	same({
		name: 'a drop with the answers of a plugin',
		value: RICH,
		run: (h) => {
			h.focus();
			const drop = (type: string, pos: number, data: DataTransfer, init: MouseEventInit = {}) => {
				const [clientX, clientY] = pointAt(h, pos);
				const event = new DragEvent(type, {
					bubbles: true,
					cancelable: true,
					clientX,
					clientY,
					...init
				});
				Object.defineProperty(event, 'dataTransfer', { value: data });
				(document.elementFromPoint(clientX, clientY) ?? h.element).dispatchEvent(event);
				return event.defaultPrevented;
			};
			for (const copies of [undefined, true, false]) {
				const { Plugin } = libOf(h);
				const off = h.composer.addPlugins([
					new Plugin({ props: copies === undefined ? {} : { dragCopies: () => copies } })
				]);
				h.select(4, 9);
				const data = new DataTransfer();
				drop('dragstart', 5, data);
				h.snapshot(`start ${copies}`, [data.getData('text/html'), data.getData('text/plain')]);
				drop('dragenter', 60, data);
				drop('dragover', 60, data);
				h.snapshot(`drop ${copies}`, drop('drop', 60, data));
				off();
			}
			const calls = recorder(h, { handleDrop: true });
			const data = new DataTransfer();
			data.setData('text/html', '<p>out</p>');
			h.snapshot('a plugin takes it', [drop('drop', 10, data), calls()]);
		}
	});

	same({
		name: 'new props, attributes and a view that is not editable',
		value: RICH,
		run: (h) => {
			const { Plugin } = libOf(h);
			let editable = true;
			h.composer.addPlugins([
				new Plugin({
					props: {
						editable: () => editable,
						attributes: (state) => ({
							class: `size-${state.doc.childCount}`,
							style: 'color: red',
							'data-a': '1',
							contenteditable: 'false'
						})
					}
				}),
				new Plugin({ props: { attributes: { class: 'more', style: 'top: 0', 'data-b': '2' } } })
			]);
			const attributes = () =>
				Object.fromEntries(
					[...h.element.attributes].map(({ name, value }) => [
						name,
						name == 'class' ? value.split(' ').sort().join(' ') : value.replace(/\s/g, '')
					])
				);
			h.snapshot('attributes', attributes());
			editable = false;
			h.view.updateState(h.composer.state);
			h.snapshot('not editable', [attributes(), h.view.editable]);
			editable = true;
			h.composer.dispatch(h.composer.state.tr.delete(0, 25));
			h.snapshot('editable, one block less', attributes());
			h.view.setProps({ handleKeyDown: (_, event) => event.key == 'F2' });
			h.snapshot('a key of the props', [h.key('F2'), h.key('F3')]);
			h.snapshot('no such prop', h.view.someProp('dragCopies') ?? null);
			h.view.updateRoot();
			h.snapshot('root', h.view.root == document);
		}
	});

	same({
		name: 'the view of a plugin, and its listeners',
		value: RICH,
		run: (h) => {
			const { Plugin } = libOf(h);
			const calls: string[] = [];
			const off = h.composer.addPlugins([
				new Plugin({
					view: () => ({
						update: (view, previous) =>
							calls.push(`update ${view.state.doc.eq(previous.doc) ? 'same' : 'changed'}`),
						destroy: () => calls.push('destroy')
					}),
					props: {
						handleDOMEvents: {
							custom: (_, event) => void calls.push(event.type),
							keydown: (_, event) => {
								calls.push(`${event.type} ${event.key}`);
								return event.key == 'q';
							}
						}
					}
				})
			]);
			h.focus();
			h.element.dispatchEvent(new Event('custom'));
			h.view.dispatchEvent(new Event('custom'));
			h.select(4);
			h.snapshot('keys', [h.key('q'), h.key('Enter')]);
			h.composer.dispatch(h.composer.state.tr.insertText('x', 1));
			off();
			h.element.dispatchEvent(new Event('custom'));
			h.snapshot('calls', calls);
		}
	});

	same({
		name: 'node views',
		value: RICH,
		run: async (h) => {
			const { Plugin } = libOf(h);
			const calls: string[] = [];
			h.composer.addPlugins([
				new Plugin({
					props: {
						nodeViews: {
							blockquote: (item, _view, getPos) => {
								const dom = document.createElement('section');
								const label = dom.appendChild(document.createElement('i'));
								label.contentEditable = 'false';
								label.textContent = 'label';
								const contentDOM = dom.appendChild(document.createElement('div'));
								return {
									dom,
									contentDOM,
									update: (next) => {
										calls.push(`update ${getPos()} ${next.childCount}`);
										return next.type == item.type;
									},
									selectNode: () => dom.classList.add('chosen'),
									deselectNode: () => dom.classList.remove('chosen'),
									stopEvent: (event) => event.type == 'keyup',
									ignoreMutation: (record) => label.contains(record.target),
									destroy: () => calls.push('destroy')
								};
							},
							codeBlock: () => ({
								dom: document.createElement('pre'),
								setSelection: (anchor, head) => calls.push(`select ${anchor} ${head}`)
							}),
							hardBreak: () => ({ dom: document.createElement('hr') })
						}
					}
				})
			]);
			h.focus();
			h.snapshot('drawn', calls.splice(0));
			h.select(60);
			await h.type('ab');
			h.snapshot('typed inside', calls.splice(0));
			h.select(55, 55, 'node');
			h.snapshot('selected', calls.splice(0));
			h.select(3);
			h.element.querySelector('i')!.textContent = 'changed';
			await h.flush();
			h.snapshot('a change that it ignores', calls.splice(0));
			h.composer.dispatch(h.composer.state.tr.delete(55, 80));
			h.snapshot('removed', calls.splice(0));
		}
	});

	same({
		name: 'decorations of each kind',
		value: RICH,
		run: async (h) => {
			const { Plugin, Decoration, DecorationSet } = libOf(h);
			const widget = (label: string) => () => {
				const dom = document.createElement('u');
				dom.textContent = label;
				return dom;
			};
			const calls: string[] = [];
			h.composer.addPlugins([
				new Plugin({
					state: {
						init: (_, state) =>
							DecorationSet.create(state.doc, [
								Decoration.inline(2, 20, { class: 'a', style: 'color: red' }),
								Decoration.inline(
									8,
									32,
									{ nodeName: 'mark', 'data-x': '1' },
									{ inclusiveEnd: true }
								),
								Decoration.inline(44, 60, { class: 'b' }, { inclusiveStart: true }),
								Decoration.node(47, 48, { class: 'chip-deco' }),
								Decoration.node(55, 78, { class: 'quote', nodeName: 'aside' }),
								Decoration.widget(5, widget('w1'), { side: -1, key: 'w1' }),
								Decoration.widget(5, widget('w2'), {
									side: 1,
									destroy: () => calls.push('destroyed')
								}),
								Decoration.widget(43, widget('w3'), { stopEvent: () => true }),
								Decoration.widget(25, widget('w4'), { ignoreSelection: true, marks: [] })
							]),
						apply: (tr, set) => set.map(tr.mapping, tr.doc, { onRemove: () => calls.push('gone') })
					},
					props: {
						decorations(state) {
							return this.getState(state);
						}
					}
				})
			]);
			h.focus();
			h.snapshot('drawn');
			h.select(5);
			await h.type('xy');
			h.snapshot('typed at a widget');
			h.select(20);
			await h.type('z');
			h.snapshot('typed at the end of a range');
			h.composer.dispatch(h.composer.state.tr.delete(4, 12));
			h.snapshot('removed a widget', calls.splice(0));
			h.composer.dispatch(h.composer.state.tr.delete(30, 70));
			h.snapshot('removed a node', calls.splice(0));
			h.composer.run('undo');
			h.composer.run('undo');
			h.snapshot('undone');
		}
	});

	same({
		name: 'coordinates and DOM positions with widgets, chips and empty blocks',
		value: doc(p(), p(mention('a')), p('x', br), node('codeBlock', text('a\n\nb')), p('שלום abc')),
		run: (h) => {
			const { size } = h.composer.state.doc.content;
			const box = h.element.getBoundingClientRect();
			for (let pos = 0; pos <= size; pos++) {
				h.snapshot(`at ${pos}`, [
					JSON.stringify(h.view.coordsAtPos(pos, 1)),
					JSON.stringify(h.view.coordsAtPos(pos, -1)),
					h.view.nodeDOM(pos)?.nodeName ?? null
				]);
			}
			for (let x = -10; x < 420; x += 23)
				for (let y = -10; y < box.height + 10; y += 11)
					h.snapshot(`${x} ${y}`, h.view.posAtCoords({ left: box.left + x, top: box.top + y }));
		}
	});
});

describe('the place of the editor', () => {
	const scrolled = (style: string): Scene['run'] => {
		return async (h) => {
			h.element.style.cssText += style;
			h.focus();
			for (const pos of [700, 10, 400, h.composer.state.doc.content.size - 1]) {
				h.select(pos);
				h.composer.dispatch(h.composer.state.tr.scrollIntoView());
				await h.wait(1);
				h.snapshot(`to ${pos}`, [
					Math.round(h.element.scrollTop),
					Math.round(h.element.scrollLeft)
				]);
			}
			h.select(0, 0, 'all');
			h.composer.dispatch(h.composer.state.tr.scrollIntoView());
			h.snapshot('to all', Math.round(h.element.scrollTop));
			const calls = recorder(h, { handleScrollToSelection: true });
			h.select(10);
			h.composer.dispatch(h.composer.state.tr.scrollIntoView());
			h.snapshot('a plugin takes it', [Math.round(h.element.scrollTop), calls()]);
		};
	};
	same({
		name: 'scrolls its box to the caret',
		value: long,
		run: scrolled('height: 100px; overflow: auto;')
	});
	same({
		name: 'scrolls to a long line',
		value: doc(p('a '.repeat(600)), p('end')),
		run: scrolled('height: 60px; width: 200px; overflow: auto; white-space: pre;')
	});
	same({
		name: 'scrolls the page and the parents to the caret',
		value: long,
		run: async (h) => {
			const box = document.createElement('div');
			box.style.cssText = 'height: 120px; overflow: auto; margin-top: 200vh; margin-bottom: 200vh';
			h.element.before(box);
			box.append(h.element);
			h.view.updateRoot();
			h.focus();
			for (const pos of [700, 10, 400]) {
				h.select(pos);
				h.composer.dispatch(h.composer.state.tr.scrollIntoView());
				await h.wait(1);
				h.snapshot(`to ${pos}`, [Math.round(box.scrollTop), Math.round(window.scrollY)]);
			}
			h.composer.dispatch(h.composer.state.tr.insertText('text before', 1));
			h.snapshot('keeps its place', Math.round(box.scrollTop));
			document.body.append(h.element);
			box.remove();
			scrollTo(0, 0);
		}
	});

	same({
		name: 'works in a shadow root',
		value: RICH,
		run: async (h) => {
			const host = document.createElement('div');
			document.body.append(host);
			host.attachShadow({ mode: 'open' }).append(h.element);
			h.view.updateRoot();
			h.snapshot('root', h.view.root == host.shadowRoot);
			h.focus();
			h.snapshot('focus', h.view.hasFocus());
			h.select(5, 9);
			h.key('Backspace');
			await h.type('typed');
			h.snapshot('typed');
			h.select(3, 30);
			h.snapshot('copy', h.copy());
			host.remove();
			document.body.append(h.element);
			h.view.updateRoot();
		}
	});

	same({
		name: 'mounts and leaves with no document around it',
		value: RICH,
		run: (h) => {
			h.element.remove();
			h.composer.dispatch(h.composer.state.tr.insertText('detached ', 1));
			h.snapshot('detached', [h.view.root == document, h.view.hasFocus()]);
			document.body.append(h.element);
			h.focus();
			h.composer.dispatch(h.composer.state.tr.insertText('back ', 1));
			h.snapshot('attached', h.view.hasFocus());
		}
	});
});

describe('several ranges and old states', () => {
	const values: ComposerValue[] = [doc(p('one'), p('two')), doc(p('one two'))];
	same({
		name: 'a new state from another document',
		value: values[0],
		run: (h) => {
			const { EditorState } = libOf(h) as unknown as typeof ownState;
			const { state } = h.composer;
			for (const value of [values[1], RICH, values[0]]) {
				const next = EditorState.create({
					doc: h.schema.nodeFromJSON(value),
					plugins: state.plugins
				});
				h.view.updateState(next);
				h.snapshot('state', h.element.innerHTML);
			}
		}
	});
});
