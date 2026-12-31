import { afterEach, describe, expect, it } from 'vitest';
import { toggleMark, setBlockType } from 'prosemirror-commands';
import { InputRule, inputRules } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { Schema as ForeignSchema } from 'prosemirror-model';
import { AllSelection, NodeSelection, Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import {
	composerMarks,
	composerNodes,
	createComposerSchema,
	mentionNodeSpec
} from '../core/schema.js';
import { ComposerContext, type ComposerOptions } from '../root/context.svelte.js';
import { clipboardEvent } from '../../test-utils/composer.js';
import { RICH, doc, p, text } from './harness.js';
import { own, reference } from './engines.js';

/**
 * An app can have its own ProseMirror packages, and give the composer a schema, plugins and
 * selections that it made with them. Those objects come from other classes than the ones of the
 * editor, and they must work the same.
 */

const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((close) => close()));

function mount(Context: typeof ComposerContext, options: Record<string, unknown>) {
	const element = document.createElement('div');
	element.style.whiteSpace = 'pre-wrap';
	document.body.append(element);
	const composer = new Context(() => options as ComposerOptions);
	const close = composer.mount(element);
	open.push(() => {
		close();
		composer.destroy();
		element.remove();
	});
	return { composer, element };
}

const foreignSchema = () =>
	new ForeignSchema({
		nodes: { ...(composerNodes as object), mention: mentionNodeSpec } as never,
		marks: composerMarks as never
	});
const press = (element: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
	element.dispatchEvent(
		new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
	);
const type = async (value: string) => {
	for (const char of value) {
		document.execCommand('insertText', false, char);
		await Promise.resolve();
	}
	await new Promise((resolve) => setTimeout(resolve, 30));
};

describe('the parts of the format that an app can read', () => {
	it('gives the state and the steps as the same JSON', () => {
		const [ours, theirs] = [ComposerContext, reference.Context].map((Context) => {
			const { composer } = mount(Context as typeof ComposerContext, {
				schema: foreignSchema(),
				defaultValue: RICH
			});
			const { tr, schema } = composer.state;
			tr.insertText('x', 3)
				.delete(8, 10)
				.setBlockType(2, 2, schema.nodes.codeBlock)
				.removeMark(26, 40)
				.addMark(44, 46, schema.marks.bold.create());
			const at = (name: string) => {
				let found = -1;
				tr.doc.descendants((node, pos) => {
					if (node.type.name == name && found < 0) found = pos;
				});
				return found;
			};
			tr.lift(tr.doc.resolve(at('blockquote') + 2).blockRange()!, 0);
			tr.setNodeAttribute(at('orderedList'), 'start', 7);
			const json = { steps: tr.steps.map((step) => step.toJSON()), state: composer.state.toJSON() };
			return JSON.parse(JSON.stringify(json));
		});
		expect(ours.state).toEqual(theirs.state);
		// One step can hold the marks of a whole range, thus the mark steps are not the same.
		const others = (steps: { stepType: string }[]) =>
			steps.filter((s) => !/mark/i.test(s.stepType));
		expect(others(ours.steps)).toEqual(others(theirs.steps));
		expect(ours.steps.map((step: { stepType: string }) => step.stepType)).toEqual(
			expect.arrayContaining(['replace', 'replaceAround', 'addMark', 'attr'])
		);
	});

	it('changes the node specs of a schema in the same way', () => {
		const [ours, theirs] = [createComposerSchema(), foreignSchema()].map((schema) => {
			const nodes = schema.spec.nodes as ReturnType<typeof createComposerSchema>['spec']['nodes'];
			const [first, second, third] = Object.keys(nodes.toObject());
			const added = { a: {}, [third]: {}, b: {} };
			return [
				nodes.addBefore(third, 'new', {}),
				nodes.addBefore('missing', first, {}),
				nodes.addToStart(second, {}),
				nodes.addToEnd(first, {}),
				nodes.update(second, {}, 'renamed'),
				nodes.update(third, {}, first),
				nodes.update('missing', {}),
				nodes.prepend(added),
				nodes.append(added),
				nodes.subtract({ [first]: {}, missing: {} })
			].map((map) => Object.keys(map.toObject()).filter((name) => name != 'mention'));
		});
		expect(ours).toEqual(theirs);
	});
});

describe('objects from the packages of the app', () => {
	it('runs a plugin with state, keys, a filter and an appended transaction', async () => {
		const key = new PluginKey<number>('count');
		const calls: string[] = [];
		const plugin = new Plugin<number>({
			key,
			state: { init: () => 0, apply: (tr, count) => count + (tr.docChanged ? 1 : 0) },
			filterTransaction: (tr) => !tr.getMeta('refuse'),
			appendTransaction: (_trs, _old, state) =>
				state.doc.textContent.endsWith('::') ? state.tr.insertText('!') : null,
			props: {
				handleKeyDown: (_view, event) => event.key === 'F2' && !!calls.push('F2'),
				handleTextInput: (_view, _from, _to, value) => {
					calls.push(value);
					return false;
				}
			},
			view: () => ({ update: () => {}, destroy: () => calls.push('destroy') })
		});
		const { composer, element } = mount(ComposerContext, {
			defaultValue: doc(p('ab')),
			plugins: [plugin]
		});
		composer.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc as never, 3) as never)
		);
		composer.focus();
		await type('::');
		expect(composer.text).toBe('ab::!');
		expect(key.getState(composer.state as never)).toBeGreaterThan(1);
		composer.dispatch(composer.state.tr.insertText('no').setMeta('refuse', true));
		expect(composer.text).toBe('ab::!');
		press(element, 'F2');
		expect(calls).toEqual([':', ':', 'F2']);
		open.splice(0).forEach((close) => close());
		expect(calls.at(-1)).toBe('destroy');
	});

	it('draws the decorations of another decoration set, and maps them', async () => {
		const plugin = new Plugin<DecorationSet>({
			state: {
				init: (_config, state) =>
					DecorationSet.create(state.doc, [
						Decoration.inline(2, 5, { class: 'mark' }),
						Decoration.widget(6, () => {
							const widget = document.createElement('i');
							widget.textContent = 'w';
							return widget;
						}),
						Decoration.node(8, 13, { 'data-node': 'yes' })
					]),
				apply: (tr, set) => set.map(tr.mapping, tr.doc)
			},
			props: {
				decorations(state) {
					return this.getState(state);
				}
			}
		});
		const engines = [own, reference].map((engine) =>
			mount(engine.Context, { defaultValue: doc(p('abcdef'), p('ghi')), plugins: [plugin] })
		);
		const same = () => {
			const [a, b] = engines.map(({ element }) => element.innerHTML);
			expect(a).toBe(b);
			return a;
		};
		expect(same()).toContain('<span class="mark">bcd</span>');
		expect(same()).toContain('data-node="yes"');
		for (const { composer } of engines) composer.dispatch(composer.state.tr.insertText('XY', 3));
		expect(same()).toContain('<span class="mark">bXYcd</span>');
		for (const { composer } of engines) composer.dispatch(composer.state.tr.delete(1, 5));
		same();
	});

	it('takes each kind of selection', () => {
		const { composer } = mount(ComposerContext, {
			defaultValue: RICH,
			schema: createComposerSchema({ nodes: { mention: mentionNodeSpec } })
		});
		const { state } = composer;
		const set = (selection: unknown) => {
			composer.dispatch(composer.state.tr.setSelection(selection as never));
			return composer.state.selection;
		};
		expect(set(TextSelection.create(state.doc as never, 8, 12))).toMatchObject({ from: 8, to: 12 });
		composer.run('bold');
		composer.run('undo');
		const all = set(new AllSelection(composer.state.doc as never));
		expect([all.from, all.to]).toEqual([0, composer.state.doc.content.size]);
		let block = 0;
		composer.state.doc.descendants((node, pos) => {
			if (node.type.name === 'blockquote') block = pos;
		});
		expect(set(NodeSelection.create(composer.state.doc as never, block)).from).toBe(block);
		composer.dispatch(composer.state.tr.deleteSelection());
		expect(composer.state.doc.textContent).not.toContain('quoted');
		composer.run('undo');
		expect(composer.state.doc.textContent).toContain('quoted');
	});

	it('runs the commands, the keys and the input rules of the app', async () => {
		const { composer, element } = mount(ComposerContext, {
			defaultValue: doc(p('one two')),
			plugins: [
				keymap({
					'Mod-h': (state, dispatch) => setBlockType(state.schema.nodes.codeBlock)(state, dispatch)
				}),
				inputRules({ rules: [new InputRule(/->$/, '→')] })
			]
		});
		const { bold } = composer.schema.marks;
		composer.dispatch(
			composer.state.tr.setSelection(
				TextSelection.create(composer.state.doc as never, 1, 4) as never
			)
		);
		toggleMark(bold as never)(composer.state as never, composer.dispatch as never);
		expect(composer.value).toEqual(doc(p(text('one', 'bold'), ' two')));
		composer.dispatch(
			composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc as never) as never)
		);
		composer.focus();
		await type('->');
		expect(composer.text).toBe('one two→');
		press(element, 'h', {
			// `Mod` is one of the two: Meta on a Mac, Ctrl elsewhere.
			ctrlKey: !/Mac/.test(navigator.platform),
			metaKey: /Mac/.test(navigator.platform),
			keyCode: 72
		} as never);
		expect(composer.state.doc.firstChild?.type.name).toBe('codeBlock');
	});

	it('edits a document with a schema of the app as the reference does', async () => {
		const results = [];
		for (const engine of [own, reference]) {
			const { composer, element } = mount(engine.Context, {
				schema: foreignSchema(),
				defaultValue: RICH
			});
			const log: unknown[] = [];
			const note = () => log.push(composer.value, element.innerHTML);
			const select = (from: number, to = from) =>
				composer.dispatch(
					composer.state.tr.setSelection(
						engine.selection.TextSelection.create(composer.state.doc as never, from, to) as never
					)
				);
			note();
			composer.focus();
			select(3);
			await type('xyz');
			note();
			select(5, 20);
			for (const name of [
				'italic',
				'bulletList',
				'blockquote',
				'undo',
				'codeBlock',
				'undo'
			] as const) {
				composer.run(name);
				note();
			}
			select(10);
			press(element, 'Enter', { keyCode: 13 } as never);
			press(element, 'Backspace', { keyCode: 8 } as never);
			note();
			const data = new DataTransfer();
			data.setData(
				'text/html',
				'<ul><li>a <b>b</b></li></ul><p onclick="x()">c<script>1</' + 'script></p><td>d</td>'
			);
			element.dispatchEvent(clipboardEvent('paste', data));
			note();
			composer.replaceRange(1, 3, { type: 'text', text: 'new' });
			composer.setLink('https://example.com/');
			note();
			composer.clear();
			composer.run('undo');
			composer.run('redo');
			composer.run('undo');
			note();
			composer.state.doc.check();
			results.push(log);
			open.splice(0).forEach((close) => close());
		}
		expect(results[0]).toEqual(results[1]);
	});
});
