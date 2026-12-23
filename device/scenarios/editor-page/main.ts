import { mount, unmount } from 'svelte';
import App from './App.svelte';

/** The page of the editor scenarios. The probe of the host sends its state and runs its commands. */
const engine = location.pathname.includes('/old/') ? 'old' : 'new';
let app: ReturnType<typeof mount> | null = null;
let context: any = null;
let scenario = '';
let sent: string[] = [];
const push = () => (window as any).__devicePush?.();
const content = () => document.querySelector<HTMLElement>('[data-composer-content]');

function pathOf(node: Node | null, offset: number) {
	const root = content();
	if (!node || !root || !root.contains(node)) return null;
	const path: number[] = [];
	for (let n: Node = node; n !== root; n = n.parentNode!) path.unshift([...n.parentNode!.childNodes].indexOf(n as ChildNode));
	return `${path.join('.')}:${offset}`;
}

/** The first text node that holds `text`, with the caret place in it. */
function find(text: string, offset: number) {
	const walker = document.createTreeWalker(content()!, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const at = walker.currentNode.nodeValue!.indexOf(text);
		if (at >= 0) return { node: walker.currentNode as Text, offset: at + offset };
	}
	return null;
}

(window as any).__device = {
	state() {
		const root = content();
		const selection = getSelection();
		const options: Record<string, number[]> = {};
		for (const element of document.querySelectorAll('[data-mention-popup] [role="option"]')) {
			const { left, top, width, height } = element.getBoundingClientRect();
			if (width) options[element.textContent!.trim()] = [left, top, width, height].map(Math.round);
		}
		return {
			engine, scenario, sent, options,
			doc: context?.state.doc.toJSON() ?? null,
			selection: context?.state.selection.toJSON() ?? null,
			text: root?.innerText ?? null,
			html: root?.innerHTML ?? null,
			dom: selection ? [pathOf(selection.anchorNode, selection.anchorOffset), pathOf(selection.focusNode, selection.focusOffset)] : null,
			focused: !!root && document.activeElement === root
		};
	},
	commands: {
		mount({ name, value, submitOn, hasSendButton }: any) {
			if (app) unmount(app);
			(document.activeElement as HTMLElement | null)?.blur?.();
			scenario = name;
			sent = [];
			context = null;
			app = mount(App, {
				target: document.getElementById('app')!,
				props: {
					engine, name, value, submitOn, hasSendButton,
					onContext: (next: unknown) => { context = next; push(); },
					onChange: push,
					onSubmit: (detail: { text: string }) => { sent.push(detail.text); push(); }
				}
			});
			scrollTo(0, 0);
			return true;
		},
		/** The place of the caret at an offset in the first text that holds `text`. */
		point({ text, offset }: any) {
			const found = find(text, offset);
			if (!found) return null;
			const range = document.createRange();
			range.setStart(found.node, found.offset);
			range.setEnd(found.node, found.offset);
			let rect = range.getBoundingClientRect();
			if (rect.height) return [rect.left, rect.top + rect.height / 2];
			range.setStart(found.node, Math.max(0, found.offset - 1));
			rect = range.getBoundingClientRect();
			return [rect.right, rect.top + rect.height / 2];
		},
		caret({ text, offset }: any) {
			const at = find(text, offset);
			if (!at) return null;
			getSelection()!.collapse(at.node, at.offset);
			return true;
		}
	}
};
push();
