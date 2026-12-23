/**
 * The press of a pointer or of a key, shared by every part that a person presses: when it ends,
 * and what a finger must not do to the control while it is down.
 *
 * Everything here starts at the press and goes with it. A part that nobody presses pays nothing.
 */

// On the control from the touch until a moment after it, for the rule below.
const TOUCH_PRESS = 'data-touch-press';

// A long press on a control selects its label or opens the callout of iOS, and two quick taps
// zoom the page. The rule stops all three. It has no specificity and it is in a layer that comes
// first in the page, so any rule of the consumer wins, a utility class in a layer included. An
// inline style would beat the classes. A control is as selectable as before for a mouse.
const TOUCH_RULE = `@layer human-kit{:where([${TOUCH_PRESS}]){touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}}`;

// How long the rule stays after the finger goes up: the second tap of a double tap comes in this
// time, and the browser reads `touch-action` before the page hears of that tap.
const TOUCH_RULE_LINGER_MS = 500;

// What a person selects, copies or opens with a long press, also inside a control. The menu of a
// link (open in a new tab, copy) is the callout: the rule never goes on a link or in one.
const KEEPS_LONG_PRESS = 'a[href],input,textarea,select';

const sheets = new WeakMap<Node, HTMLStyleElement>();

/** Stops the long press and the double tap of a touch on the control. */
function holdTouchRule(element: Element, target: HTMLElement, id: string) {
	if (target.isContentEditable || target.closest(KEEPS_LONG_PRESS)) return;

	const root = element.getRootNode() as Document | ShadowRoot;
	if (!sheets.get(root)?.isConnected) {
		const sheet = document.createElement('style');
		// A strict policy of the page lets the style in with the nonce of the page.
		sheet.nonce = document.querySelector<HTMLElement>('[nonce]')?.nonce ?? '';
		sheet.textContent = TOUCH_RULE;
		((root as Document).head ?? root).prepend(sheet);
		sheets.set(root, sheet);
	}
	element.setAttribute(TOUCH_PRESS, id);
}

/** How a part follows its press: `followPress` for a control, `trackPress` for the others. */
type Follow = (event: PointerEvent, end: (event: PointerEvent) => void) => void;

/**
 * Follows the press that a `pointerdown` starts on the element of the handler, and calls `end`
 * one time: when the pointer goes up anywhere, when the browser takes it for a scroll, or when a
 * finger leaves the control. A long press stays as the browser has it: for a link, for a row of
 * content, and for what a person presses one time. A control uses `followPress`.
 *
 * The end is heard on the window, before the page can stop the event. The browser captures a
 * finger to the element it lands on, so no `pointerout` says that it left: the position does. A
 * finger that comes back does not press again, because the browser sends no click for it.
 *
 * A part that can leave in the middle of a press gives a `signal`: the listeners go with it, and
 * `end` is not called.
 */
export function trackPress(
	event: PointerEvent,
	end: (event: PointerEvent) => void,
	hold?: typeof holdTouchRule,
	signal?: AbortSignal
) {
	const element = event.currentTarget as HTMLElement;
	const isTouch = event.pointerType === 'touch';
	// Read once, before the styles of the press can change it.
	const box = element.getBoundingClientRect();
	// The rule is of the last touch: the timer of an earlier one leaves it alone.
	const id = `${event.pointerId}`;
	if (isTouch) hold?.(element, event.target as HTMLElement, id);

	const listening = new AbortController();
	// The listener on the long-lived signal goes with the press, thus presses do not pile up on it.
	signal?.addEventListener('abort', () => listening.abort(), {
		once: true,
		signal: listening.signal
	});
	const handle = (next: PointerEvent) => {
		const { clientX: x, clientY: y } = next;
		if (
			next.pointerId !== event.pointerId ||
			(next.type === 'pointermove' &&
				(!isTouch || (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)))
		) {
			return;
		}
		listening.abort();
		if (hold && isTouch) {
			setTimeout(() => {
				if (element.getAttribute(TOUCH_PRESS) === id) element.removeAttribute(TOUCH_PRESS);
			}, TOUCH_RULE_LINGER_MS);
		}
		end(next);
	};
	for (const type of ['pointerup', 'pointercancel', 'pointermove'] as const) {
		window.addEventListener(type, handle, { capture: true, signal: listening.signal });
	}
}

/** `trackPress` for a control: a long press does not select its label, and no double tap zooms. */
export const followPress: Follow = (event, end) => trackPress(event, end, holdTouchRule);

/** Whether the key presses a button: `Enter` or the space bar. */
export function isPressKey(event: KeyboardEvent): boolean {
	return event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar';
}

/**
 * Follows the press that a `keydown` starts on the element of the handler, and calls `end` one
 * time: when the key goes up, or when the element loses the focus.
 */
export function followKeyPress(event: KeyboardEvent, end: () => void) {
	const listening = new AbortController();
	const options = { capture: true, signal: listening.signal };
	const handle = (next: Event) => {
		if (next.type === 'keyup' && (next as KeyboardEvent).key !== event.key) return;
		listening.abort();
		end();
	};
	window.addEventListener('keyup', handle, options);
	event.currentTarget!.addEventListener('blur', handle, options);
}

/**
 * Shows `data-pressed` during the press that the event starts, on a part that keeps no press
 * state of its own. Give it the `pointerdown` and the `keydown` of the part.
 *
 * @param follow `followPress` for a control, `trackPress` for a link or a row of content.
 * @param shown The element that shows the press. The default is the element of the handler.
 */
export function showPress(event: Event, follow: Follow, shown = event.currentTarget as Element) {
	const element = event.currentTarget as HTMLElement;
	if (element.matches(':disabled,[aria-disabled="true"]')) return;
	const press = () => shown.setAttribute('data-pressed', 'true');
	const release = () => shown.removeAttribute('data-pressed');

	if (event.type === 'keydown') {
		const { key, repeat } = event as KeyboardEvent;
		// The space bar scrolls the page: it does not press a link.
		if (repeat || event.target !== element || !isPressKey(event as KeyboardEvent)) return;
		if (key !== 'Enter' && element.localName === 'a') return;
		press();
		followKeyPress(event as KeyboardEvent, release);
		return;
	}

	if ((event as PointerEvent).button !== 0) return;
	press();
	// A mouse that comes back with its button down presses again, as on a native button.
	element.addEventListener('pointerleave', release);
	element.addEventListener('pointerenter', press);
	follow(event as PointerEvent, () => {
		element.removeEventListener('pointerleave', release);
		element.removeEventListener('pointerenter', press);
		release();
	});
}

/** An action that gives a `<button>` or a link its `data-pressed`. See `showPress`. */
export function pressable(element: HTMLElement, follow: Follow) {
	const handle = (event: Event) => showPress(event, follow);
	element.addEventListener('pointerdown', handle);
	element.addEventListener('keydown', handle);
}
