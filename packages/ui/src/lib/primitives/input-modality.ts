import { isApplePlatform } from '../internal/environment.js';

export type InputModality = 'keyboard' | 'pointer' | 'virtual';

let currentModality: InputModality = 'virtual';

/**
 * Timestamp of the last real user input (keydown/pointerdown/mousedown). A focus move with no
 * recent input event was not produced by the keyboard or a pointer — it came from a script or
 * an assistive technology (screen-reader virtual cursor), so it re-classifies as 'virtual'.
 * `Date.now()` (not `performance.now()`) so fake-timer test environments can advance it.
 */
const RECENT_INPUT_WINDOW_MS = 50;
let lastInputEventTime = Number.NEGATIVE_INFINITY;

const listenedWindows = new WeakSet<Window>();

/**
 * Notified whenever the modality changes. `data-focus-visible` is otherwise a snapshot taken
 * when the element took focus, so a pointer press followed by a key press left the ring off
 * while the browser had already flipped `:focus-visible` back on.
 */
const modalityListeners = new Set<(modality: InputModality) => void>();

function setModality(next: InputModality) {
	if (currentModality === next) return;
	currentModality = next;
	for (const listener of [...modalityListeners]) {
		listener(next);
	}
}

let forcedFocusTarget: HTMLElement | null = null;
let forcedFocusModality: InputModality | null = null;
/**
 * The element that `focusWithModality` focuses, for the length of its synchronous `focus()` call.
 * The `focus` event fires before `focusin`, and a focus handler can consume the forced pair first,
 * so `focusin` cannot rely on that pair to know that the modality is already set.
 */
let programmaticFocusTarget: HTMLElement | null = null;

let returnedFocusTarget: HTMLElement | null = null;

/** A plain `focus()` that `isFocusFromLibrary` can tell from one of the page. */
export function returnFocusTo(target: HTMLElement, options?: FocusOptions): void {
	returnedFocusTarget = target;
	target.focus(options);
	returnedFocusTarget = null;
}

/**
 * Whether the focus event that runs now comes from the library, for example when a layer closes
 * and gives the focus back to its trigger. The user did not go to `target`.
 */
export function isFocusFromLibrary(target: HTMLElement): boolean {
	return programmaticFocusTarget === target || returnedFocusTarget === target;
}

export function isModifierOnlyKey(event: KeyboardEvent): boolean {
	return (
		event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta'
	);
}

function isKeyboardModalityKey(event: KeyboardEvent): boolean {
	if (event.ctrlKey || event.metaKey) return false;
	// Safari goes to links and buttons with Option+Tab. On the other platforms Alt+Tab changes the
	// window, and the page can get the same keydown before it loses the focus.
	if (event.altKey && !(isApplePlatform && event.key === 'Tab')) return false;
	if (isModifierOnlyKey(event)) return false;
	return true;
}

function ensureWindowListeners(win: Window | null | undefined) {
	if (!win) return;
	if (listenedWindows.has(win)) return;

	const onKeyDown = (event: KeyboardEvent) => {
		lastInputEventTime = Date.now();
		if (!isKeyboardModalityKey(event)) return;
		setModality('keyboard');
	};

	const onPointerDown = () => {
		lastInputEventTime = Date.now();
		setModality('pointer');
	};

	const onFocusIn = (event: FocusEvent) => {
		// A programmatic focus with an explicit modality (`focusWithModality`) must keep it —
		// its focusin fires synchronously, before the forced pair is consumed/cleared.
		if (forcedFocusTarget !== null && event.target === forcedFocusTarget) return;
		if (programmaticFocusTarget !== null && event.target === programmaticFocusTarget) return;
		// Focus that follows real input keeps the modality that input established.
		if (Date.now() - lastInputEventTime <= RECENT_INPUT_WINDOW_MS) return;
		// No recent keyboard/pointer input: this focus move came from an assistive technology
		// (or a script), so focus rings must show again.
		setModality('virtual');
	};

	win.addEventListener('keydown', onKeyDown, true);
	win.addEventListener('pointerdown', onPointerDown, true);
	win.addEventListener('mousedown', onPointerDown, true);
	win.addEventListener('focusin', onFocusIn, true);

	listenedWindows.add(win);
}

export function initInputModality(target?: HTMLElement | null) {
	ensureWindowListeners(
		target?.ownerDocument?.defaultView ?? (typeof window === 'undefined' ? null : window)
	);
}

function inferModalityFromEvent(event: Event | undefined): InputModality | undefined {
	if (event instanceof KeyboardEvent) return isKeyboardModalityKey(event) ? 'keyboard' : undefined;
	// A click with no press count comes from the keyboard (`Enter` or `Space` on a button). A
	// `PointerEvent` is a `MouseEvent`.
	if (event instanceof MouseEvent)
		return event.type === 'click' && event.detail === 0 ? 'keyboard' : 'pointer';
	return undefined;
}

export function trackInteractionModality(event?: Event, target?: HTMLElement | null): void {
	initInputModality(target);
	const inferred = inferModalityFromEvent(event);
	if (inferred) setModality(inferred);
}

export function getInteractionModality(): InputModality {
	return currentModality;
}

/**
 * Calls `listener` whenever the interaction modality changes, and returns the unsubscribe
 * function. Components use it to re-read `shouldShowFocusVisible` for an element that already
 * holds focus: the browser re-evaluates `:focus-visible` on its own, and this is what lets a
 * component notice.
 */
export function subscribeInputModality(listener: (modality: InputModality) => void): () => void {
	initInputModality();
	modalityListeners.add(listener);
	return () => {
		modalityListeners.delete(listener);
	};
}

export function shouldShowFocusVisible(target: HTMLElement | null): boolean {
	if (!target) return false;
	let modality = currentModality;
	// The modality of `focusWithModality` for its target, read once.
	if (forcedFocusTarget === target && forcedFocusModality) {
		modality = forcedFocusModality;
		forcedFocusTarget = forcedFocusModality = null;
	}
	if (modality === 'pointer') return false;
	// A key press is the input that a ring answers, so the modality decides. The browser does not
	// always agree: Firefox keeps `:focus-visible` off for an element that a script focuses after a
	// mouse press, also when a key press comes in between, so the arrow keys of a grid showed no ring.
	if (modality === 'keyboard') return true;
	// With no input to read (a script, or a screen reader), the browser decides.
	return target.matches(':focus-visible');
}

export function focusWithModality(
	target: HTMLElement,
	modality: InputModality,
	options?: FocusOptions
) {
	initInputModality(target);
	// The forced target/modality pair is a synchronous safety net so a focus handler that runs
	// immediately after target.focus() can resolve the intended modality without racing async timing.
	// If it is consumed later, currentModality still preserves the same modality as fallback.
	forcedFocusTarget = target;
	forcedFocusModality = modality;
	setModality(modality);

	programmaticFocusTarget = target;
	try {
		if (modality === 'pointer') {
			const pointerFocusOptions = {
				...(options ?? {}),
				focusVisible: false
			} as FocusOptions & { focusVisible?: boolean };
			target.focus(pointerFocusOptions);
		} else {
			target.focus(options);
		}
	} finally {
		programmaticFocusTarget = null;
	}

	queueMicrotask(() => {
		if (forcedFocusTarget !== target) return;
		forcedFocusTarget = null;
		forcedFocusModality = null;
	});
}

export function resolveCloseInteractionModality(reason: string, event?: Event): InputModality {
	// A `CloseWatcher`, such as for Back, gives a `close` event with the reason of `Escape` but with
	// no key: the last input says how the user works.
	if (event?.type === 'close') return currentModality;
	if (reason === 'escape-key') return 'keyboard';
	if (event instanceof KeyboardEvent) return 'keyboard';
	if (event instanceof PointerEvent || event instanceof MouseEvent) return 'pointer';
	if (reason === 'outside-press') return 'pointer';
	return 'virtual';
}
