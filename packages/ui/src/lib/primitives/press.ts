/**
 * The press of a pointer or of a key, shared by every part that a person presses: when it ends,
 * and what a finger must not do to the control while it is down.
 *
 * What follows a press starts at the press and goes with it. Only the rule of `addTouchRule` is
 * in the page before: it goes in as the code of the first control loads.
 */

import { on } from 'svelte/events';
import { browser } from '../internal/environment.js';

// On the control from the touch until a moment after it, for the rule of `holdTouchRule`. It
// is also the id of the style element with that rule.
const TOUCH_PRESS = 'data-touch-press';

// How long the rule stays after the finger goes up: the second tap of a double tap comes in this
// time, and the browser reads `touch-action` before the page hears of that tap.
const TOUCH_RULE_LINGER_MS = 500;

// What a person selects, copies or opens with a long press, also inside a control. The menu of a
// link (open in a new tab, copy) is the callout: the rule never goes on a link or in one.
const KEEPS_LONG_PRESS = 'a[href],input,textarea,select';

/**
 * Adds the rule that stops the long press and the double tap of a touch on a control, one time, to
 * the document or the shadow root.
 *
 * A long press selects the label or opens the callout of iOS, and two quick taps zoom the page.
 * One rule stops all three. It is in the weakest cascade layer, so any rule of the consumer wins,
 * a utility class in a layer included. An inline style would beat the classes. A control is as
 * selectable as before for a mouse.
 *
 * A new style sheet can make the browser restyle the full page, which the first tap of a large
 * page must not wait for. Thus the rule of the document goes in before the first press: see
 * `followPress`. A shadow root or a second document gets it at its first touch.
 *
 * The weakest layer is a new one in the first layer of the page, and it can go last in the head.
 * A new first layer is as weak. But a layer in front of the others makes Chrome register each
 * `@property` and each font again, and then restyle and lay out the full page at the first touch.
 */
function addTouchRule(root: Document | ShadowRoot) {
	// The root of an element that is not in the page has no such function.
	if (root.getElementById?.(TOUCH_PRESS)) return;

	const style = document.createElement('style');
	let layer = '@layer hk';
	let add: 'append' | 'prepend' = 'append';
	style.id = TOUCH_PRESS;
	// A strict policy of the page lets the style in with the nonce of the page.
	style.nonce = document.querySelector<HTMLElement>('[nonce]')?.nonce ?? '';
	try {
		[...root.styleSheets].some((sheet) =>
			[...sheet.cssRules].some(
				(rule) =>
					// Most rules of a page are style rules (1), and their text is slow to get.
					rule.type !== 1 &&
					rule.cssText.includes('layer') &&
					(layer = rule.cssText.match(/^@layer [\w.-]+/)![0])
			)
		);
	} catch {
		// The first layer is not known: it has no name, it is in a condition or an import, or a
		// sheet of another origin comes before it.
		add = 'prepend';
	}
	style.textContent = `${layer}.hk{[${TOUCH_PRESS}]{touch-action:manipulation;-webkit-user-select:none;-webkit-touch-callout:none}}`;
	((root as Document).head ?? root)[add](style);
}

/** Puts the control under the rule of `addTouchRule`, for the press of a finger. */
function holdTouchRule(element: Element, target: HTMLElement, id: string) {
	if (target.isContentEditable || target.closest(KEEPS_LONG_PRESS)) return;

	addTouchRule(element.getRootNode() as Document | ShadowRoot);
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

function createFollowPress(): Follow {
	if (browser) addTouchRule(document);
	return (event, end) => trackPress(event, end, holdTouchRule);
}

/**
 * `trackPress` for a control: a long press does not select its label, and no double tap zooms.
 *
 * The rule goes in the page as this loads. The annotation lets a bundler drop it, and the rule
 * with it, from an app with no such control.
 */
export const followPress: Follow = /* @__PURE__ */ createFollowPress();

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
	// `on`: Chromium sends `blur` while Svelte takes the focused element out, and `end` changes
	// state.
	on(event.currentTarget!, 'blur', handle, options);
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

/**
 * Gives a `<button>` or a link its `data-pressed` (see `showPress`), and returns the element. It is
 * for the setter of a `bind:this`, which costs no effect: `(node) => (element = pressable(node, …))`.
 */
export function pressable<Node extends HTMLElement>(element: Node | null, follow: Follow) {
	const handle = (event: Event) => showPress(event, follow);
	element?.addEventListener('pointerdown', handle);
	element?.addEventListener('keydown', handle);
	return element;
}
