import { mount, unmount } from 'svelte';
import App from './App.svelte';
import type { ComposerContext, ComposerValue } from '../lib/composer/index.js';
import type { Node as EditorNode } from '../lib/internal/editor/model/index.js';

let app: ReturnType<typeof mount> | undefined;
let context: ComposerContext;
let sent: string[] = [];
const errors: string[] = [];
addEventListener('error', (event) => errors.push(event.message));
addEventListener('unhandledrejection', (event) => errors.push(String(event.reason)));

const content = () => document.querySelector<HTMLElement>('[data-composer-content]')!;
const SHORT: Record<string, string> = { paragraph: 'p', bulletList: 'ul', listItem: 'li' };

/** A short form of a document, such as `p(hi [@Ana])`. */
function short(node: EditorNode): string {
	if (node.isText) return node.text!;
	if (node.type.name === 'mention') return `[@${node.attrs.label}]`;
	let inner = '';
	node.forEach((child) => (inner += short(child)));
	return node.type.name === 'doc' ? inner : `${SHORT[node.type.name] ?? node.type.name}(${inner})`;
}

/** What `android.mjs` calls from the outside. All coordinates are CSS pixels of the layout viewport. */
const device = {
	mount(value?: ComposerValue) {
		if (app) unmount(app);
		(document.activeElement as HTMLElement | null)?.blur();
		sent = [];
		scrollTo(0, 0);
		app = mount(App, {
			target: document.getElementById('app')!,
			props: {
				value,
				onContext: (next) => (context = next),
				onSubmit: (text) => sent.push(text)
			}
		});
	},
	state() {
		const { doc } = context.state;
		return {
			doc: short(doc),
			// The text of the document and the text on the screen, which must be the same.
			text: doc.textBetween(0, doc.content.size, '', (leaf) => `@${leaf.attrs.label}`),
			shown: content().textContent!.replace(/[\u200b\ufeff]/g, ''),
			sent,
			errors,
			focused: document.activeElement === content()
		};
	},
	/** The box of the first visible element: left, top, width, height. */
	box(selector: string, text = '') {
		const found = [...document.querySelectorAll(selector)].find(
			(element) => element.getClientRects().length && element.textContent!.includes(text)
		);
		if (!found) return null;
		const { left, top, width, height } = found.getBoundingClientRect();
		return [left, top, width, height];
	},
	/** The part of the page that the keyboard does not cover. */
	view() {
		const { width, height, offsetTop } = visualViewport!;
		return { width, top: offsetTop, bottom: offsetTop + height, scale: devicePixelRatio };
	},
	/** Puts the caret after the first `text`: a tap can move it to the end of a word. */
	caret(text: string) {
		const walker = document.createTreeWalker(content(), NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const at = walker.currentNode.nodeValue!.indexOf(text);
			if (at < 0) continue;
			getSelection()!.collapse(walker.currentNode, at + text.length);
			return true;
		}
		return false;
	},
	/** Gives the place of the next touch, which a layer keeps away from the page. */
	touched: null as number[] | null,
	catchTouch() {
		device.touched = null;
		const layer = document.createElement('div');
		layer.style.cssText = 'position:fixed;inset:0;z-index:9999;touch-action:none';
		for (const type of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click'])
			layer.addEventListener(type, (event) => event.preventDefault(), { passive: false });
		layer.addEventListener('pointerdown', (event) => {
			device.touched = [event.clientX, event.clientY];
			setTimeout(() => layer.remove(), 300);
		});
		document.body.append(layer);
	}
};
(window as unknown as { device: typeof device }).device = device;
