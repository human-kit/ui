import { browser, isApplePlatform } from '../../internal/environment.js';

/**
 * The input modality, for the focus contract of `@human-kit/ui`: a focus that a pointer gave
 * does not show `data-focus-visible`. This is the subset of the ui primitive that a chart needs.
 */
export type Modality = 'keyboard' | 'pointer' | 'virtual';

let modality: Modality = 'virtual';
let lastInput = -Infinity;
const listeners = new Set<() => void>();
// A server has no events to listen to.
let installed = !browser;

function set(next: Modality) {
	if (modality === next) return;
	modality = next;
	[...listeners].forEach((listener) => listener());
}

function install() {
	if (installed) return;
	installed = true;
	const on = <E extends Event>(type: string, handler: (event: E) => void) =>
		window.addEventListener(type, handler as (event: Event) => void, true);
	on<KeyboardEvent>('keydown', (event) => {
		lastInput = Date.now();
		if (event.ctrlKey || event.metaKey) return;
		// Safari goes to links and buttons with Option+Tab. On the other platforms Alt+Tab changes the
		// window, and the page can get the same keydown before it loses the focus.
		if (!event.altKey || (isApplePlatform && event.key === 'Tab')) set('keyboard');
	});
	on('pointerdown', () => {
		lastInput = Date.now();
		set('pointer');
	});
	// A focus move without a recent input came from assistive technology or a script.
	on('focusin', () => Date.now() - lastInput > 50 && set('virtual'));
}

/** Calls `listener` at each change of the modality. Returns the function that stops it. */
export function onModalityChange(listener: () => void): () => void {
	install();
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** Whether the element must show `data-focus-visible`. */
export function isFocusVisible(element: Element | null | undefined): boolean {
	install();
	return !!element && modality !== 'pointer' && element.matches(':focus-visible');
}

/** Focuses the element without a focus ring, as a pointer press does. */
export function focusFromPointer(element: HTMLElement | SVGElement) {
	install();
	set('pointer');
	element.focus({ focusVisible: false, preventScroll: true } as FocusOptions);
}
