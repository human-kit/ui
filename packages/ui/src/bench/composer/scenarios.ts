import type { ComposerValue } from '../../lib/composer/root/context.svelte.js';
import { own, reference, type Engine } from '../../lib/composer/parity/engines.js';

/**
 * The time and the memory of the composer on the two engines: the removed packages (the frozen
 * copy of the composer in `parity/reference`) and the engine of the package.
 *
 * The browser makes each edit (`execCommand`), thus a sample holds the change of the DOM, the
 * read of the mutation, the transaction, the update of the view and the layout. The engines take
 * turns, and the order changes on each round. `native` is the same edit in the same markup with
 * no editor: the part that no engine can remove.
 */

const WORDS = 'the quick brown fox jumps over a lazy dog while seven small birds sing'.split(' ');
const sentence = (seed: number, words: number) =>
	Array.from({ length: words }, (_, i) => WORDS[(seed * 7 + i * 5) % WORDS.length]).join(' ');

const text = (value: string, marks?: string[]): ComposerValue => ({
	type: 'text',
	text: value,
	...(marks ? { marks: marks.map((type) => ({ type })) } : {})
});
const paragraph = (seed: number, words = 12): ComposerValue => ({
	type: 'paragraph',
	content: [
		text(sentence(seed, words / 3) + ' '),
		text(sentence(seed + 1, words / 3), ['bold']),
		text(' ' + sentence(seed + 2, words / 3))
	]
});
const paragraphs = (count: number): ComposerValue => ({
	type: 'doc',
	content: Array.from({ length: count }, (_, i) => paragraph(i))
});
const oneBlock = (words: number): ComposerValue => ({
	type: 'doc',
	content: [{ type: 'paragraph', content: [text(sentence(1, words))] }]
});
const mentions = (count: number): ComposerValue => ({
	type: 'doc',
	content: Array.from({ length: count / 5 }, (_, i) => ({
		type: 'paragraph',
		content: Array.from({ length: 5 }, (_, j) => [
			text(sentence(i + j, 3) + ' '),
			{
				type: 'mention',
				attrs: { trigger: '@', id: `u${i}-${j}`, label: `User ${i} ${j}`, data: null }
			}
		])
			.flat()
			.concat(text(' end'))
	}))
});

export const DOCS: Record<string, ComposerValue> = {
	empty: { type: 'doc', content: [{ type: 'paragraph' }] },
	'1 paragraph': paragraphs(1),
	'2000 paragraphs': paragraphs(2000),
	'1 block of 20000 words': oneBlock(20000),
	'500 mentions': mentions(500)
};

export type Mounted = {
	composer: InstanceType<Engine['Context']>;
	element: HTMLElement;
	unmount: () => void;
};

const schemas = new Map<string, ReturnType<Engine['createSchema']>>();
function schemaOf(engine: Engine) {
	let schema = schemas.get(engine.name);
	if (!schema) {
		schema = engine.createSchema({ nodes: { mention: engine.mentionNodeSpec } });
		schemas.set(engine.name, schema);
	}
	return schema;
}

export function mount(
	engine: Engine,
	doc: ComposerValue,
	extra: Record<string, unknown> = {}
): Mounted {
	const element = document.createElement('div');
	element.style.cssText = 'white-space: pre-wrap; overflow-wrap: break-word; width: 600px;';
	document.body.append(element);
	const composer = new engine.Context(() => ({
		schema: schemaOf(engine),
		defaultValue: doc,
		onValueChange: () => {},
		...extra
	}));
	const destroy = composer.mount(element);
	return {
		composer,
		element,
		unmount: () => {
			destroy();
			composer.destroy();
			element.remove();
		}
	};
}

export const layout = (element: HTMLElement) => void element.offsetHeight;
/** Mutation observers run in the microtask checkpoint. */
const flush = async () => {
	await Promise.resolve();
	await Promise.resolve();
};
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

export function caretAt(m: Mounted, place: 'start' | 'middle' | 'end') {
	const { doc } = m.composer.state;
	const half = doc.childCount > 1 ? doc.child(Math.floor(doc.childCount / 2)) : null;
	let pos = 1;
	if (place === 'end') pos = doc.content.size - 1;
	if (place === 'middle') {
		if (half) doc.forEach((node, offset) => node === half && (pos = offset + 4));
		else pos = Math.floor(doc.content.size / 2);
	}
	const Selection = m.composer.state.selection.constructor as unknown as {
		create(doc: unknown, pos: number): never;
	};
	m.composer.dispatch(m.composer.state.tr.setSelection(Selection.create(doc, pos)));
	m.composer.focus();
}

export async function key(m: Mounted, char: string) {
	const target = m.element;
	const start = performance.now();
	target.dispatchEvent(
		new KeyboardEvent('keydown', { key: char, bubbles: true, cancelable: true })
	);
	document.execCommand('insertText', false, char);
	await flush();
	layout(target);
	return performance.now() - start;
}

/** The same markup, editable, with no editor. */
export async function nativeKey(html: string, place: 'start' | 'middle' | 'end') {
	const element = document.createElement('div');
	element.style.cssText = 'white-space: pre-wrap; overflow-wrap: break-word; width: 600px;';
	element.contentEditable = 'true';
	element.innerHTML = html;
	document.body.append(element);
	element.focus();
	const blocks = element.children;
	const block =
		place === 'start'
			? blocks[0]
			: place === 'end'
				? blocks[blocks.length - 1]
				: blocks[Math.floor(blocks.length / 2)];
	const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
	const node = walker.nextNode() as Text | null;
	if (node) {
		const at = place === 'start' ? 0 : place === 'end' ? node.length : Math.floor(node.length / 2);
		getSelection()?.collapse(node, at);
	}
	layout(element);
	const samples: number[] = [];
	for (let i = 0; i < 12; i++) {
		const start = performance.now();
		document.execCommand('insertText', false, 'x');
		await flush();
		layout(element);
		samples.push(performance.now() - start);
	}
	element.remove();
	return [samples.slice(2).reduce((sum, time) => sum + time, 0) / 10];
}

const HTML_PASTE = Array.from(
	{ length: 1000 },
	(_, i) =>
		`<p style="margin:0">${sentence(i, 4)} <b>${sentence(i + 1, 4)}</b> <a href="https://example.com/${i}">${sentence(i + 2, 2)}</a></p>`
).join('');

function paste(m: Mounted, html: string, plain = '') {
	const data = new DataTransfer();
	data.setData('text/html', html);
	data.setData('text/plain', plain);
	m.element.dispatchEvent(
		new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
	);
}

type Scenario = {
	name: string;
	rounds: number;
	native?: { doc: string; place: 'start' | 'middle' | 'end' };
	run: (engine: Engine) => Promise<number[]>;
};

/** Each sample is the mean of 10 keys: a key in a short document is near the resolution of the clock. */
const typing = (doc: string, place: 'start' | 'middle' | 'end', rounds: number): Scenario => ({
	name: `type at the ${place}: ${doc}`,
	rounds: rounds * 2,
	native: { doc, place },
	run: async (engine) => {
		const m = mount(engine, DOCS[doc]);
		caretAt(m, place);
		await settle();
		const samples: number[] = [];
		for (let i = 0; i < 12; i++) samples.push(await key(m, 'x'));
		m.unmount();
		return [samples.slice(2).reduce((sum, time) => sum + time, 0) / 10];
	}
});

export const SCENARIOS: Scenario[] = [
	...['empty', '1 paragraph', '2000 paragraphs', '1 block of 20000 words', '500 mentions'].map(
		(doc): Scenario => ({
			name: `mount: ${doc}`,
			rounds: doc === 'empty' || doc === '1 paragraph' ? 30 : 12,
			run: async (engine) => {
				if (doc === 'empty' || doc === '1 paragraph') {
					// One mount takes less than the resolution of the clock.
					const all: Mounted[] = [];
					const start = performance.now();
					for (let i = 0; i < 20; i++) {
						all.push(mount(engine, DOCS[doc]));
						layout(all[i].element);
					}
					const time = (performance.now() - start) / all.length;
					for (const m of all) m.unmount();
					return [time];
				}
				const start = performance.now();
				const m = mount(engine, DOCS[doc]);
				layout(m.element);
				const time = performance.now() - start;
				m.unmount();
				return [time];
			}
		})
	),
	...['1 paragraph', '2000 paragraphs'].map((doc): Scenario => ({
		name: `first key: ${doc}`,
		rounds: 30,
		run: async (engine) => {
			const m = mount(engine, DOCS[doc]);
			caretAt(m, 'middle');
			await settle();
			const time = await key(m, 'x');
			m.unmount();
			return [time];
		}
	})),
	typing('1 paragraph', 'end', 30),
	typing('2000 paragraphs', 'start', 8),
	typing('2000 paragraphs', 'middle', 8),
	typing('2000 paragraphs', 'end', 8),
	typing('1 block of 20000 words', 'middle', 8),
	typing('500 mentions', 'middle', 8),
	{
		name: 'paste 1000 rich paragraphs',
		rounds: 10,
		run: async (engine) => {
			const m = mount(engine, DOCS.empty);
			m.composer.focus();
			await settle();
			const start = performance.now();
			paste(m, HTML_PASTE);
			layout(m.element);
			const time = performance.now() - start;
			m.unmount();
			return [time];
		}
	},
	{
		name: 'select all and delete: 2000 paragraphs',
		rounds: 10,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			m.composer.focus();
			await settle();
			const start = performance.now();
			for (const init of [
				{ key: 'a', keyCode: 65, ctrlKey: true },
				{ key: 'Backspace', keyCode: 8 }
			]) {
				m.element.dispatchEvent(
					new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
				);
			}
			layout(m.element);
			const time = performance.now() - start;
			if (!m.composer.isEmpty) throw new Error(`${engine.name}: the document is not empty`);
			m.unmount();
			return [time];
		}
	},
	{
		name: 'undo and redo one edit: 2000 paragraphs',
		rounds: 10,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			caretAt(m, 'middle');
			await settle();
			await key(m, 'x');
			const samples: number[] = [];
			for (let i = 0; i < 6; i++) {
				const start = performance.now();
				m.composer.run('undo');
				m.composer.run('redo');
				layout(m.element);
				samples.push(performance.now() - start);
			}
			m.unmount();
			return samples.slice(1);
		}
	},
	{
		name: 'undo a delete of 2000 paragraphs',
		rounds: 8,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			m.composer.focus();
			m.composer.clear();
			await settle();
			const start = performance.now();
			m.composer.run('undo');
			layout(m.element);
			const time = performance.now() - start;
			m.unmount();
			return [time];
		}
	},
	{
		name: 'Enter at the middle: 2000 paragraphs',
		rounds: 8,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			caretAt(m, 'middle');
			await settle();
			const samples: number[] = [];
			for (let i = 0; i < 6; i++) {
				const start = performance.now();
				m.element.dispatchEvent(
					new KeyboardEvent('keydown', {
						key: 'Enter',
						keyCode: 13,
						bubbles: true,
						cancelable: true
					})
				);
				layout(m.element);
				samples.push(performance.now() - start);
			}
			m.unmount();
			return samples.slice(1);
		}
	},
	{
		name: 'bold over the whole document: 2000 paragraphs',
		rounds: 8,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			m.composer.focus();
			m.element.dispatchEvent(
				new KeyboardEvent('keydown', {
					key: 'a',
					keyCode: 65,
					ctrlKey: true,
					bubbles: true,
					cancelable: true
				})
			);
			await settle();
			const start = performance.now();
			m.composer.run('italic');
			layout(m.element);
			const time = performance.now() - start;
			m.unmount();
			return [time];
		}
	},
	{
		name: 'unmount: 2000 paragraphs',
		rounds: 12,
		run: async (engine) => {
			const m = mount(engine, DOCS['2000 paragraphs']);
			layout(m.element);
			const start = performance.now();
			m.unmount();
			return [performance.now() - start];
		}
	}
];

export const only = import.meta.env.VITE_BENCH_ONLY as string | undefined;
const engineNames = ((import.meta.env.VITE_BENCH_ENGINES as string) || 'prosemirror,own').split(
	','
);
export const ENGINES = [reference, own].filter((engine) => engineNames.includes(engine.name));
