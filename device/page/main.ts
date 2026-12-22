import { mount, unmount } from 'svelte';
import App from './App.svelte';

/** The page of the device tests: the driver sends commands, and the page sends its state. */
const engine = location.pathname.includes('/old/') ? 'old' : 'new';
const loaded = Date.now();
const run = new URLSearchParams(location.search).get('run') ?? '';
let app: ReturnType<typeof mount> | null = null;
let context: any = null;
let scenario = '';
let done = 0;
let reply: unknown = null;
let log: string[] = [];
let sent: string[] = [];
let errors: string[] = [];

const send = (path: string, body: unknown) =>
	fetch(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

const content = () => document.querySelector<HTMLElement>('[data-composer-content]');

function pathOf(node: Node | null, offset: number) {
	const root = content();
	if (!node || !root || !root.contains(node)) return null;
	const path: number[] = [];
	for (let n: Node = node; n !== root; n = n.parentNode!)
		path.unshift([...n.parentNode!.childNodes].indexOf(n as ChildNode));
	return `${path.join('.')}:${offset}`;
}

const box = (element: Element) => {
	const { left, top, width, height } = element.getBoundingClientRect();
	return [left, top, width, height].map(Math.round);
};

function state() {
	const root = content();
	const selection = getSelection();
	const targets: Record<string, number[]> = {};
	for (const element of document.querySelectorAll('[data-target]'))
		targets[element.getAttribute('data-target')!] = box(element);
	for (const element of document.querySelectorAll('[data-mention-popup][data-state="open"] [role="option"]'))
		targets[`option:${element.textContent!.trim()}`] = box(element);
	if (root) targets.content = box(root);
	return {
		engine, loaded, scenario, done, reply, targets, log, sent, errors,
		doc: context?.state.doc.toJSON() ?? null,
		selection: context?.state.selection.toJSON() ?? null,
		text: root?.innerText ?? null,
		html: root?.innerHTML ?? null,
		dom: selection ? [pathOf(selection.anchorNode, selection.anchorOffset), pathOf(selection.focusNode, selection.focusOffset)] : null,
		focused: !!root && document.activeElement === root,
		viewport: { inner: [innerWidth, innerHeight], visual: [visualViewport?.width, visualViewport?.height, visualViewport?.offsetTop, visualViewport?.pageTop, visualViewport?.scale], screen: [screen.width, screen.height], ratio: devicePixelRatio, scroll: scrollY },
		agent: navigator.userAgent
	};
}

let timer = 0;
let last = '';
function push() {
	clearTimeout(timer);
	timer = window.setTimeout(() => {
		const next = JSON.stringify(state());
		if (next === last) return;
		last = next;
		send(`/state?run=${run}`, JSON.parse(next)).catch(() => (last = ''));
	}, 60);
}

for (const type of ['keydown', 'beforeinput', 'input', 'compositionstart', 'compositionupdate', 'compositionend', 'paste', 'copy', 'cut', 'contextmenu'])
	document.addEventListener(
		type,
		(event) => {
			const e = event as any;
			const entry = [type, e.inputType ?? e.key ?? '', type === 'keydown' ? `${e.keyCode}${e.shiftKey ? ' shift' : ''}` : '', e.data ?? ''].filter(Boolean).join(' ');
			log.push(entry);
			push();
		},
		true
	);
for (const type of ['pointerdown', 'click'])
	document.addEventListener(type, (event) => { const e = event as PointerEvent; log.push(`${type} ${Math.round(e.clientX)},${Math.round(e.clientY)}`); push(); }, true);
document.addEventListener('selectionchange', push);
visualViewport?.addEventListener('resize', push);
visualViewport?.addEventListener('scroll', push);
window.addEventListener('resize', push);
window.addEventListener('focus', push, true);
window.addEventListener('blur', push, true);
window.addEventListener('error', (event) => { errors.push(event.message); push(); });
window.addEventListener('unhandledrejection', (event) => { errors.push(String(event.reason)); push(); });

/** The text nodes in the order of the document, with the caret places in each. */
function find(text: string, offset: number) {
	const walker = document.createTreeWalker(content()!, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const at = walker.currentNode.nodeValue!.indexOf(text);
		if (at >= 0) return { node: walker.currentNode as Text, offset: at + offset };
	}
	return null;
}

const commands: Record<string, (args: any) => unknown> = {
	mount({ name, value, submitOn }) {
		if (app) unmount(app);
		(document.activeElement as HTMLElement | null)?.blur?.();
		scenario = name;
		log = []; sent = []; errors = []; context = null;
		app = mount(App, {
			target: document.getElementById('app')!,
			props: {
				engine, name, value, submitOn,
				onContext: (next: unknown) => { context = next; push(); },
				onChange: push,
				onSubmit: (detail: { value: unknown }) => { sent.push(content()?.innerText ?? ''); push(); }
			}
		});
		scrollTo(0, 0);
		return true;
	},
	/** The place of the caret at an offset in the first text that holds `text`. */
	point({ text, offset }) {
		const found = find(text, offset);
		if (!found) return null;
		const range = document.createRange();
		range.setStart(found.node, found.offset);
		range.setEnd(found.node, found.offset);
		let rect = range.getBoundingClientRect();
		if (!rect.height) {
			range.setStart(found.node, Math.max(0, found.offset - 1));
			rect = range.getBoundingClientRect();
			return [rect.right, rect.top + rect.height / 2];
		}
		return [rect.left, rect.top + rect.height / 2];
	},
	/** Puts the DOM selection at a place, as a user can do with a drag of the caret. */
	caret({ text, offset, to }) {
		const from = find(text, offset);
		if (!from) return null;
		const end = to ? find(to[0], to[1])! : from;
		getSelection()!.setBaseAndExtent(from.node, from.offset, end.node, end.offset);
		return true;
	},
	clearLog() { log = []; return true; },
	blur() { (document.activeElement as HTMLElement | null)?.blur?.(); return true; }
};

async function poll() {
	for (;;) {
		try {
			const response = await fetch(`/cmd?engine=${engine}&loaded=${loaded}&done=${done}&run=${run}`);
			const next = await response.json();
			if (!next.id) continue;
			try { reply = commands[next.type](next.args ?? {}); } catch (error) { reply = { error: String(error) }; }
			done = next.id;
			push();
		} catch {
			await new Promise((resolve) => setTimeout(resolve, 300));
		}
	}
}
push();
poll();
