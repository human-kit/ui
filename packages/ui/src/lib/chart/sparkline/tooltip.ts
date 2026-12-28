/**
 * One tooltip for all the sparklines of a document. The listeners are on the document, thus a
 * sparkline adds no listener, and a grid can have thousands of them.
 */
import { isFocusVisible } from '../internal/modality.js';
import { markOf, places, position, stats, type Numbers } from './model.js';
import type { SparklineShape } from './types.js';

export type TooltipInfo = {
	values: Numbers;
	shape: SparklineShape;
	/** The name of the series. */
	name: string | undefined;
	/** The summary of the series. */
	text: string;
	/** The x value and the y value of one point, as text. */
	point: (index: number) => [x: string, y: string];
};

type Host = {
	count: number;
	tip: HTMLElement;
	bubble: HTMLElement;
	dot: HTMLElement;
	/** The sparkline of the tooltip that shows. */
	active: Element | null;
	/** The point under the pointer, or `null` for the summary of the focus. */
	index: number | null;
	/** The element that has the focus, while its tooltip shows. */
	focus: Element | null;
	timer: ReturnType<typeof setTimeout> | undefined;
	off: () => void;
};

const registry = new WeakMap<Element, () => TooltipInfo>();
const hosts = new WeakMap<Document, Host>();
/** The time to move the pointer from a sparkline to its tooltip. */
const LEAVE = 100;

/**
 * The position of the tooltip, and a small default look with no specificity. A rule of the
 * application for `[data-tooltip]` wins, as for `Chart.Tooltip`.
 */
const CSS = [
	'[data-sparkline-tooltip]{position:fixed;inset:0 auto auto 0;width:0;height:0;margin:0;padding:0;border:0;overflow:visible;background:none;pointer-events:none;z-index:2147483647}',
	':where([data-sparkline-tooltip]>[data-tooltip]){position:absolute;box-sizing:border-box;width:max-content;max-width:min(320px,100vw - 8px);padding:4px 8px;border:1px solid GrayText;border-radius:4px;background:Canvas;color:CanvasText;font:12px/1.35 system-ui,sans-serif;pointer-events:auto}',
	':where([data-sparkline-dot]){position:absolute;box-sizing:border-box;width:7px;height:7px;margin:-3.5px;border:1px solid Canvas;border-radius:50%;background:CanvasText}',
	':where([data-sparkline-tooltip] [hidden]){display:none}'
].join('');

const styled = new WeakSet<Document>();

function adoptStyles(doc: Document): void {
	const view = doc.defaultView;
	if (styled.has(doc) || !view || !doc.adoptedStyleSheets) return;
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(CSS);
	doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
	styled.add(doc);
}

const mirrored = (element: Element) =>
	element.ownerDocument.defaultView!.getComputedStyle(element).transform.startsWith('matrix(-1');

function indexAt(svg: Element, info: TooltipInfo, event: PointerEvent): number {
	const box = svg.getBoundingClientRect();
	const type = info.shape.type ?? 'line';
	let f =
		type === 'bar'
			? (event.clientY - box.top) / box.height
			: (event.clientX - box.left) / box.width;
	if (type !== 'bar' && mirrored(svg)) f = 1 - f;
	f = Math.min(1, Math.max(0, f || 0));
	const n = info.values.length;
	return markOf(type) !== 'bar' ? Math.round(f * (n - 1)) : Math.min(n - 1, Math.floor(f * n));
}

function hide(host: Host): void {
	clearTimeout(host.timer);
	host.timer = undefined;
	if (!host.active) return;
	host.active = host.focus = null;
	if (host.tip.matches('[popover]:popover-open')) host.tip.hidePopover();
	else host.tip.hidden = true;
}

function show(host: Host, svg: Element, index: number | null): void {
	const info = registry.get(svg)?.();
	if (!info || !svg.isConnected || !info.values.length) return hide(host);
	const { tip, bubble, dot } = host;
	const doc = svg.ownerDocument;
	const view = doc.defaultView!;
	if (index !== null) index = Math.min(index, info.values.length - 1);
	clearTimeout(host.timer);
	host.timer = undefined;
	host.active = svg;
	host.index = index;

	// A tooltip in the top layer is above a dialog, and no container cuts it.
	if (!tip.isConnected) doc.body.append(tip);
	tip.hidden = false;
	if (tip.popover === 'manual' && !tip.matches(':popover-open')) tip.showPopover();

	const style = view.getComputedStyle(svg);
	tip.style.colorScheme = style.colorScheme;
	tip.dir = style.direction;
	// The class names of the sparkline, thus a theme of the charts also reaches its tooltip.
	tip.className = svg.getAttribute('class') ?? '';
	if (info.name) bubble.setAttribute('data-series', info.name);
	else bubble.removeAttribute('data-series');
	// The parts of `Chart.Tooltip`: the x value first, then the series and the y value.
	const [x, y] = index === null ? ['', info.text] : info.point(index);
	const key = bubble.firstElementChild as HTMLElement;
	const value = bubble.lastElementChild as HTMLElement;
	key.textContent = x;
	key.hidden = !x;
	const series = value.firstElementChild as HTMLElement;
	// The summary starts with the name already.
	series.textContent = index === null ? '' : (info.name ?? '');
	series.hidden = !series.textContent;
	value.lastChild!.textContent = y;

	const box = svg.getBoundingClientRect();
	let left = box.left + box.width / 2;
	let top = box.top;
	const point = index !== null && info.values[index] !== null;
	dot.hidden = !point;
	if (point) {
		const s = stats(info.values);
		const [px, py] = position(info.values, index!, places(info.values, s, info.shape));
		const atX = box.left + ((mirrored(svg) ? 100 - px : px) / 100) * box.width;
		const atY = box.top + (py / 100) * box.height;
		dot.style.left = `${atX}px`;
		dot.style.top = `${atY}px`;
		if (info.shape.type !== 'bar') left = atX;
		else top = atY;
	}
	const width = bubble.offsetWidth;
	const height = bubble.offsetHeight;
	const room = doc.documentElement.clientWidth;
	bubble.style.left = `${Math.max(4, Math.min(left - width / 2, room - width - 4))}px`;
	// Above the sparkline, or below it when there is no room.
	bubble.style.top = `${top - height - 6 >= 0 ? top - height - 6 : box.bottom + 6}px`;
}

function hostOf(doc: Document): Host {
	const host = hosts.get(doc);
	if (host) return host;
	const tip = doc.createElement('div');
	tip.setAttribute('data-sparkline-tooltip', '');
	// The accessible name of the sparkline has this text already.
	tip.setAttribute('aria-hidden', 'true');
	if ('popover' in tip) tip.popover = 'manual';
	const bubble = doc.createElement('div');
	bubble.setAttribute('data-tooltip', '');
	const key = doc.createElement('div');
	key.setAttribute('data-tooltip-key', '');
	const value = doc.createElement('div');
	value.setAttribute('data-tooltip-value', '');
	const series = doc.createElement('span');
	series.setAttribute('data-tooltip-series', '');
	value.append(series, doc.createTextNode(''));
	bubble.append(key, value);
	const dot = doc.createElement('span');
	dot.setAttribute('data-sparkline-dot', '');
	tip.append(bubble, dot);
	doc.body.append(tip);
	adoptStyles(doc);

	const view = doc.defaultView!;
	const h: Host = {
		count: 0,
		tip,
		bubble,
		dot,
		active: null,
		index: null,
		focus: null,
		timer: undefined,
		off: () => {}
	};
	const target = (event: Event) => event.composedPath()[0] as Element;
	const sparkline = (element: Element | null | undefined) => {
		const found = element?.closest?.('[data-sparkline]');
		return found && registry.has(found) ? found : null;
	};
	const leave = () => {
		if (h.active && !h.focus) h.timer ??= setTimeout(() => hide(h), LEAVE);
	};
	// Only the movement of the pointer, and a tap, start a tooltip. Content that scrolls below a
	// pointer at rest thus does not replace the tooltip of the keyboard focus.
	const move = (event: PointerEvent) => {
		const at = target(event);
		if (tip.contains(at)) {
			clearTimeout(h.timer);
			h.timer = undefined;
			return;
		}
		const svg = sparkline(at);
		if (!svg) return leave();
		const index = indexAt(svg, registry.get(svg)!(), event);
		const same = h.active === svg && h.index === index;
		clearTimeout(h.timer);
		h.timer = undefined;
		h.focus = null;
		if (!same) show(h, svg, index);
	};
	const out = (event: PointerEvent) => {
		// The pointer left the window. A finger that lifts keeps the tooltip of its tap.
		if (!event.relatedTarget && event.pointerType !== 'touch') leave();
	};
	const focusin = (event: FocusEvent) => {
		const at = target(event);
		// In a grid, the cell has the focus and the sparkline is in it.
		const svg =
			sparkline(at) ??
			(at.matches?.('[role=gridcell],[role=rowheader],td,th')
				? sparkline(at.querySelector('[data-sparkline]'))
				: null);
		// The rule of the chart: a focus that a pointer gave shows no tooltip.
		if (!svg || !isFocusVisible(at)) return hide(h);
		h.focus = at;
		show(h, svg, null);
	};
	const focusout = () => {
		if (h.focus) hide(h);
	};
	const keydown = (event: KeyboardEvent) => {
		// Only a visible tooltip uses the key; otherwise a dialog around the sparkline gets it.
		if (event.key !== 'Escape' || !h.active) return;
		event.preventDefault();
		hide(h);
	};
	const scroll = () => {
		if (!h.active) return;
		// The keyboard scrolls the cell that gets the focus into view. Then the tooltip goes with it.
		if (h.focus?.contains(h.active)) show(h, h.active, null);
		else hide(h);
	};
	const listeners = [
		['pointermove', move],
		['pointerdown', move],
		['pointerout', out],
		['focusin', focusin],
		['focusout', focusout],
		['keydown', keydown]
	] as [string, EventListener][];
	for (const [name, listener] of listeners) doc.addEventListener(name, listener, true);
	view.addEventListener('scroll', scroll, { capture: true, passive: true });
	h.off = () => {
		hide(h);
		for (const [name, listener] of listeners) doc.removeEventListener(name, listener, true);
		view.removeEventListener('scroll', scroll, true);
		tip.remove();
		hosts.delete(doc);
	};
	hosts.set(doc, h);
	return h;
}

/** Gives a tooltip to a sparkline. The function that it returns takes the tooltip away. */
export function watch(svg: Element, info: () => TooltipInfo): () => void {
	const doc = svg.ownerDocument;
	const host = hostOf(doc);
	host.count++;
	registry.set(svg, info);
	return () => {
		registry.delete(svg);
		if (host.active === svg) hide(host);
		if (--host.count === 0) host.off();
	};
}

/** Writes the tooltip again, when the data of its sparkline changed. */
export function refresh(svg: Element): void {
	const host = hosts.get(svg.ownerDocument);
	if (host?.active === svg) show(host, svg, host.index);
}
