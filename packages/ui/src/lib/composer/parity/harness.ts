import type { MentionHostAdapter } from '../../mention/core/controller.svelte.js';
import { userEvent } from 'vitest/browser';
import type { ComposerOptions, ComposerValue } from '../root/context.svelte.js';
import { own, reference, type Engine } from './engines.js';

/** The seed of the random scenes. The same seed makes the same scenes in each browser. */
export function random(seed: number) {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return {
		next,
		int: (max: number) => Math.floor(next() * max),
		pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]
	};
}

export type Random = ReturnType<typeof random>;

export const text = (value: string, ...marks: (string | Record<string, unknown>)[]) =>
	({
		type: 'text',
		text: value,
		...(marks.length
			? { marks: marks.map((mark) => (typeof mark === 'string' ? { type: mark } : mark)) }
			: {})
	}) as ComposerValue;
export const link = (href: string) => ({ type: 'link', attrs: { href, title: null } });
export const node = (type: string, ...content: (ComposerValue | string)[]): ComposerValue => ({
	type,
	...(content.length
		? { content: content.map((item) => (typeof item === 'string' ? text(item) : item)) }
		: {})
});
export const p = (...content: (ComposerValue | string)[]) => node('paragraph', ...content);
export const doc = (...content: ComposerValue[]) => node('doc', ...content);
export const br: ComposerValue = { type: 'hardBreak' };
export const mention = (label: string): ComposerValue => ({
	type: 'mention',
	attrs: { trigger: '@', id: label.toLowerCase(), label, data: null }
});
export const image: ComposerValue = {
	type: 'image',
	attrs: { src: 'https://example.com/a.png', alt: 'A', title: null }
};

/** The document as nodes the user can type in, with each kind of block, mark and leaf. */
export const RICH = doc(
	p('Hello ', text('bold', 'bold'), ' and ', text('both', 'bold', 'italic'), ' end'),
	p('A ', text('link', link('https://example.com/')), ' then ', text('code', 'code')),
	p('Hi ', mention('Ada'), ' and ', mention('Bob')),
	node('blockquote', p('quoted text'), p('second')),
	node('bulletList', node('listItem', p('one')), node('listItem', p('two'))),
	{
		type: 'orderedList',
		attrs: { order: 3 },
		content: [node('listItem', p('three'), node('bulletList', node('listItem', p('nested'))))]
	},
	{ type: 'codeBlock', attrs: { language: 'js' }, content: [text('let a = 1;\nlet b;')] },
	p('line', br, 'break'),
	p('שלום עולם hello مرحبا'),
	p('👩‍👩‍👧 é 🇨🇴 end'),
	p()
);

/**
 * The time that the engines read. The undo groups depend on it, and on a slow machine the real time
 * would group the same edits in two ways.
 */
let clock = 0;

/** A place in the DOM as a path of child indexes from the editor, to compare two editors. */
function pathOf(root: Node, node: Node | null, offset: number): string {
	if (!node || !root.contains(node)) return 'outside';
	const path: number[] = [];
	for (let scan = node; scan !== root; scan = scan.parentNode as Node) {
		path.unshift([...(scan.parentNode as Node).childNodes].indexOf(scan as ChildNode));
	}
	return `${path.join('.')}:${offset}`;
}

export type Snapshot = {
	step: string;
	doc: unknown;
	selection: unknown;
	storedMarks: unknown;
	html: string;
	dom: string;
	/** The positions of the document at the two ends of the DOM selection. */
	caret: [number, number] | null;
	text: string;
	changes: number;
	last: unknown;
	result?: unknown;
};

export class Harness {
	readonly element: HTMLElement;
	readonly composer: InstanceType<Engine['Context']>;
	readonly log: Snapshot[] = [];
	readonly schema: ReturnType<Engine['createSchema']>;
	#changes: unknown[] = [];
	#destroy: () => void;
	/** The editor as the suggestions of a mention see it. */
	mention!: MentionHostAdapter;
	#controller = {
		composing: false,
		connect: (adapter: MentionHostAdapter) => {
			this.mention = adapter;
			return () => {};
		},
		update: () => {},
		handleKeydown: () => false,
		compositionStart: () => {},
		compositionEnd: () => {},
		close: () => {}
	};

	constructor(
		readonly engine: Engine,
		value: ComposerValue,
		options: Partial<ComposerOptions> & { dir?: string; chips?: boolean } = {}
	) {
		const { dir, chips, ...rest } = options;
		this.schema = engine.createSchema({ nodes: { mention: engine.mentionNodeSpec } });
		this.element = document.createElement('div');
		this.element.className = 'ProseMirror';
		this.element.style.cssText =
			'white-space: pre-wrap; overflow-wrap: break-word; width: 400px; font: 16px/20px monospace;';
		if (dir) this.element.dir = dir;
		document.body.append(this.element);
		this.composer = new engine.Context(() => ({
			schema: this.schema,
			defaultValue: value,
			onValueChange: (next) => this.#changes.push(next),
			plugins: [
				engine.createMentionPlugin({
					controller: this.#controller as never,
					triggers: () => ['@'],
					renderChip: chips
						? (target, token) => {
								target.innerHTML = `<b>${token.label}</b>`;
								return () => {};
							}
						: undefined
				})
			],
			...rest
		}));
		this.#destroy = this.composer.mount(this.element);
	}

	get view() {
		return this.composer.view!;
	}

	/** The selection of the state, by kind and position. The classes are the classes of the engine. */
	select(anchor: number, head = anchor, kind: 'text' | 'node' | 'all' = 'text') {
		const { state } = this.composer;
		const { selection } = this.engine;
		const next =
			kind === 'all'
				? new selection.AllSelection(state.doc)
				: kind === 'node'
					? selection.NodeSelection.create(state.doc, anchor)
					: selection.TextSelection.between(state.doc.resolve(anchor), state.doc.resolve(head));
		this.composer.dispatch(state.tr.setSelection(next));
	}

	focus() {
		this.composer.focus();
	}

	snapshot(step: string, result?: unknown) {
		const { state } = this.composer;
		const selection = getSelection();
		const focused = this.composer.view?.hasFocus();
		this.log.push({
			step,
			doc: state.doc.toJSON(),
			selection: state.selection.toJSON(),
			storedMarks: state.storedMarks?.map((mark) => mark.toJSON()) ?? null,
			html: this.element.innerHTML,
			dom: focused
				? `${pathOf(this.element, selection!.anchorNode, selection!.anchorOffset)} ${pathOf(this.element, selection!.focusNode, selection!.focusOffset)}`
				: 'no focus',
			caret:
				focused && this.element.contains(selection!.anchorNode)
					? [
							this.view.posAtDOM(selection!.anchorNode!, selection!.anchorOffset),
							this.view.posAtDOM(selection!.focusNode!, selection!.focusOffset)
						]
					: null,
			text: this.composer.text,
			changes: this.#changes.length,
			last: this.#changes.at(-1) ?? null,
			result
		});
	}

	/** A key event with no default action of the browser: only the engine acts on it. */
	key(key: string, init: KeyboardEventInit = {}) {
		const codes: Record<string, number> = {
			Enter: 13,
			Backspace: 8,
			Delete: 46,
			Tab: 9,
			Escape: 27,
			ArrowLeft: 37,
			ArrowUp: 38,
			ArrowRight: 39,
			ArrowDown: 40
		};
		const event = new KeyboardEvent('keydown', {
			key,
			keyCode: codes[key] ?? key.toUpperCase().charCodeAt(0),
			bubbles: true,
			cancelable: true,
			...init
		});
		const handled = !this.element.dispatchEvent(event);
		this.element.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, ...init }));
		return handled;
	}

	/** Text that the browser inserts, as it does for a key press. */
	async type(value: string) {
		for (const char of new Intl.Segmenter().segment(value)) {
			const code = char.segment.toUpperCase().charCodeAt(0);
			const down = new KeyboardEvent('keydown', {
				key: char.segment,
				keyCode: code,
				bubbles: true,
				cancelable: true
			});
			if (!this.element.dispatchEvent(down)) continue;
			const press = new KeyboardEvent('keypress', {
				key: char.segment,
				charCode: char.segment.charCodeAt(0),
				bubbles: true,
				cancelable: true
			});
			if (this.element.dispatchEvent(press)) {
				document.execCommand('insertText', false, char.segment);
			}
			await this.flush();
		}
	}

	paste(html: string | null, plain = '', files: File[] = []) {
		const data = new DataTransfer();
		if (html !== null) data.setData('text/html', html);
		if (plain) data.setData('text/plain', plain);
		for (const file of files) data.items.add(file);
		const event = new ClipboardEvent('paste', {
			clipboardData: data,
			bubbles: true,
			cancelable: true
		});
		// Firefox gives a new event an empty clipboard.
		if (event.clipboardData !== data) {
			Object.defineProperty(event, 'clipboardData', { value: data });
		}
		return !this.element.dispatchEvent(event);
	}

	/** What a copy or a cut puts in the clipboard. */
	copy(type: 'copy' | 'cut' = 'copy') {
		const data = new DataTransfer();
		const event = new ClipboardEvent(type, {
			clipboardData: data,
			bubbles: true,
			cancelable: true
		});
		Object.defineProperty(event, 'clipboardData', { value: data });
		this.element.dispatchEvent(event);
		return { html: data.getData('text/html'), text: data.getData('text/plain') };
	}

	press(keys: string) {
		return userEvent.keyboard(keys);
	}

	/** Mutation observers run in the microtask checkpoint. */
	async flush() {
		clock++;
		await Promise.resolve();
		await Promise.resolve();
	}

	wait(ms: number) {
		clock += ms;
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	/** The text node that holds `value`, to change the DOM by hand as an extension does. */
	textNode(value: string): Text {
		const walker = document.createTreeWalker(this.element, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			if (walker.currentNode.nodeValue?.includes(value)) return walker.currentNode as Text;
		}
		throw new Error(`No text node with "${value}"`);
	}

	destroy() {
		this.#destroy();
		this.composer.destroy();
		this.element.remove();
	}
}

export type Scene = {
	name: string;
	value: ComposerValue;
	options?: ConstructorParameters<typeof Harness>[2];
	run: (h: Harness) => Promise<void> | void;
};

/** Runs the scene on one engine and returns what it recorded. */
export async function play(engine: Engine, scene: Scene): Promise<Snapshot[]> {
	const { now } = Date;
	clock = 1_700_000_000_000;
	Date.now = () => clock;
	// The old engine throws in a key handler when the DOM selection is outside of the editor.
	const quiet = (event: ErrorEvent) => {
		event.preventDefault();
		event.stopImmediatePropagation();
	};
	if (engine === reference) window.addEventListener('error', quiet, true);
	const h = new Harness(engine, scene.value, scene.options);
	try {
		h.snapshot('mount');
		await scene.run(h);
		await h.flush();
		h.snapshot('end');
		return h.log;
	} finally {
		h.destroy();
		getSelection()?.removeAllRanges();
		Date.now = now;
		window.removeEventListener('error', quiet, true);
	}
}

/** The logs of the two engines for the scene: the test asserts that they are the same. */
export async function both(scene: Scene): Promise<{ before: Snapshot[]; after: Snapshot[] }> {
	return { before: await play(reference, scene), after: await play(own, scene) };
}
