import { isRtl } from '../../internal/rtl.js';
import { trackInteractionModality } from '../../primitives/input-modality.js';
import type { ToolbarOrientation } from '../types.js';
import { isComposingKey } from '../../internal/composition.js';

const FOCUSABLE =
	'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex]';
// An item of a group that has its own roving focus. Its `-1` says "not the tab stop now". On any
// other element it says "not a tab stop" (the stepper of a number field, a hidden input).
const ROVING_ITEM = '[data-toggle-root],[role="radio"],[role="tab"]';
// The nearest of these holds the element. A popup rendered in place owns its own focus.
const SCOPE =
	'[role="toolbar"],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[role="grid"],[role="tree"]';
const DISABLED_SCOPE = '[data-toolbar-root][data-disabled],[data-toolbar-group][data-disabled]';
// A screen reader reads the first one, and the styles of most controls use the second one. The last
// one is for a text field only: no event stops the text of an input method editor.
const DISABLED_ATTRIBUTES = ['aria-disabled', 'data-disabled', 'readonly'];
// The events that change a value or run an action. The hover and the focus are not among them, thus
// the tooltip of a disabled control works.
const GUARDED =
	'keydown keyup pointerdown pointerup mousedown mousemove mouseup click dblclick auxclick contextmenu touchstart touchmove touchend wheel beforeinput paste cut drop dragstart'.split(
		' '
	);
// The page around the toolbar gets the end of a press: a drag from elsewhere can end here.
const RELEASE = /up$/;
// The browser scrolls the page, or shows its own menu.
const NATIVE_DEFAULT = /^(wheel|touchstart|contextmenu)$|move$/;
// The controls that the browser changes with one of these events.
const NATIVE_CONTROL = 'select:focus,[type="range"]';
const INPUT_WITHOUT_TEXT = /^(button|checkbox|color|file|image|radio|range|reset|submit)$/;

type TextField = HTMLInputElement | HTMLTextAreaElement;

function isTextField(element: Element): element is TextField {
	return (
		element.localName === 'textarea' ||
		(element.localName === 'input' && !INPUT_WITHOUT_TEXT.test((element as HTMLInputElement).type))
	);
}

/** Whether the arrow key leaves the item, or belongs to the text in it. */
function leavesItem(item: HTMLElement, key: string): boolean {
	// The segments of a date field are editable, but each one holds one value and no caret.
	if (item.isContentEditable) return item.role === 'spinbutton';
	if (!isTextField(item)) return true;
	// The arrow keys move in the open popup of a combobox.
	if (item.ariaExpanded === 'true') return false;
	// The up and down keys do not move the caret of a single line.
	const vertical = key === 'ArrowUp' || key === 'ArrowDown';
	if (vertical && item.localName === 'input') return true;
	const { selectionStart: start, selectionEnd: end, value } = item;
	// The browser does not tell where the caret is in an email, number or date input.
	if (start === null) return value === '';
	if (start !== end) return false;
	const forward = vertical ? key === 'ArrowDown' : (key === 'ArrowRight') !== isRtl(item);
	return start === (forward ? value.length : 0);
}

function isShown(element: Element): boolean {
	return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
}

export type RovingFocusOptions = {
	orientation: () => ToolbarOrientation;
	loop: () => boolean;
};

export type RovingFocus = {
	sync: () => void;
	destroy: () => void;
};

/**
 * One tab stop for every control in `root`, and the arrow keys between them.
 *
 * It reads the controls from the DOM, in their order, and sets their `tabindex`: a control needs
 * no wrapper and does not know about the toolbar. A control that sets its own `tabindex` later (a
 * toggle in a group does) is corrected by the observer.
 *
 * It listens in the capture phase, thus the arrow keys reach the toolbar before a group, a
 * trigger or a field inside, which then does not get them.
 */
export function createRovingFocus(root: HTMLElement, options: RovingFocusOptions): RovingFocus {
	/** The controls whose `tabindex` the toolbar holds. */
	const managed = new WeakSet<Element>();
	/** For each attribute, the items that have it from the toolbar, and not from themselves. */
	const held = DISABLED_ATTRIBUTES.map((name) => ({ name, items: new WeakSet<Element>() }));
	let items: HTMLElement[] = [];
	let current: HTMLElement | null = null;
	// No layout is read before the first one (see the resize observer).
	let laidOut = false;
	let guarding = false;
	let press: Event | null = null;
	const canStop = (element: HTMLElement) => !laidOut || isShown(element);

	/** A control that writes one of the attributes owns it from then on. */
	function release(records: MutationRecord[]) {
		for (const { attributeName, target } of records) {
			for (const { name, items } of held) {
				if (name === attributeName) items.delete(target as Element);
			}
		}
	}

	function sync() {
		// A control and its toolbar can change in the same step.
		release(observer.takeRecords());
		const controls = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
			(element) => element.closest(SCOPE) === root
		);
		const found = controls.filter(
			(element) =>
				!element.matches(':disabled') &&
				(element.tabIndex >= 0 || managed.has(element) || element.matches(ROVING_ITEM))
		);
		const previousIndex = current ? items.indexOf(current) : -1;
		// A focusable box around other controls (a date field) is not an item, but it is not a
		// second tab stop either.
		items = found.filter((element, index) => !element.contains(found[index + 1] ?? null));

		if (!current || !items.includes(current) || !canStop(current)) {
			// The item that took the place of the last one, or the nearest that the user can see.
			const from = Math.min(Math.max(previousIndex, 0), items.length - 1);
			current =
				items.slice(from).find(canStop) ??
				items.slice(0, Math.max(from, 0)).reverse().find(canStop) ??
				items[0] ??
				null;
		}

		for (const element of found) {
			managed.add(element);
			const tabIndex = element === current ? '0' : '-1';
			if (element.getAttribute('tabindex') !== tabIndex) element.setAttribute('tabindex', tabIndex);
		}

		const guarded = guarding;
		guard(root.matches(DISABLED_SCOPE) || root.querySelector(DISABLED_SCOPE) !== null);
		// Each control, and not only the items: a stepper is not a tab stop, but it looks disabled.
		for (const element of guarded || guarding ? controls : []) {
			const disabled = element.closest(DISABLED_SCOPE) !== null;
			for (const { name, items } of held) {
				if (name === 'readonly' && !isTextField(element)) continue;
				if (disabled && (element.getAttribute(name) ?? 'false') === 'false') {
					items.add(element);
					element.setAttribute(name, 'true');
				} else if (!disabled && items.delete(element)) {
					element.removeAttribute(name);
				}
			}
		}
		// The changes of the toolbar itself.
		observer.takeRecords();
	}

	const observer = new MutationObserver((records) => {
		release(records);
		// The text of a button changes more often than the controls do.
		const isElement = (node: Node) => node.nodeType === 1;
		if (
			records.some(
				(record) =>
					record.type === 'attributes' ||
					Array.from(record.addedNodes).some(isElement) ||
					Array.from(record.removedNodes).some(isElement)
			)
		) {
			sync();
		}
	});

	function handleFocusIn(event: FocusEvent) {
		const target = event.target as HTMLElement;
		if (target === current || !items.includes(target)) return;
		current = target;
		sync();
	}

	function move(from: number, step: 1 | -1, loop: boolean): HTMLElement | undefined {
		for (let index = from + step, visited = 0; visited < items.length; index += step, visited++) {
			if (loop) index = (index + items.length) % items.length;
			const item = items[index];
			if (!item || isShown(item)) return item;
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		const { key } = event;
		const target = event.target as HTMLElement;
		const index = items.indexOf(target);
		if (index < 0 || event.defaultPrevented || isComposingKey(event)) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;

		const text = isTextField(target) || (target.isContentEditable && target.role !== 'spinbutton');
		const horizontal = options.orientation() === 'horizontal';
		let next: HTMLElement | undefined;
		if (key === 'Home' || key === 'End') {
			if (text) return;
			next = key === 'Home' ? move(-1, 1, false) : move(items.length, -1, false);
		} else {
			const back = horizontal ? 'ArrowLeft' : 'ArrowUp';
			if (key !== back && key !== (horizontal ? 'ArrowRight' : 'ArrowDown')) return;
			// Shift extends a selection.
			if (text && (event.shiftKey || !leavesItem(target, key))) return;
			next = move(index, (key === back) !== (horizontal && isRtl(root)) ? -1 : 1, options.loop());
		}

		// The toolbar takes the key: a number field does not also change its value.
		event.preventDefault();
		event.stopPropagation();
		trackInteractionModality(event, target);
		if (!next || next === target) return;
		next.focus();
		// The same as `Tab` into the field: one more arrow key goes past the text.
		if (isTextField(next)) next.select();
	}

	/**
	 * Keeps the event from a control in a disabled toolbar or group.
	 *
	 * The toolbar stops the event before it reaches the control, thus it does not matter which
	 * control it is, or how it listens.
	 */
	function block(event: Event) {
		const { type } = event;
		const target = event.target as HTMLElement;
		const scope = target.closest(DISABLED_SCOPE);
		const { key } = event as KeyboardEvent;
		if (!scope || key === 'Tab') return;

		const escape = key === 'Escape';
		if (escape || RELEASE.test(type)) {
			// `Escape` closes the open popup of a control.
			if (target === scope || (escape && target.ariaExpanded === 'true')) return;
			event.stopImmediatePropagation();
			// The control does not get the event, but a dialog around the toolbar does.
			const copy = new (event.constructor as typeof Event)(type, event);
			if (event.defaultPrevented) copy.preventDefault();
			if (!scope.dispatchEvent(copy)) event.preventDefault();
			return;
		}

		// A move acts only after a press. The page can follow the pointer over the toolbar.
		if (!type.endsWith('move')) event.stopImmediatePropagation();
		if (!NATIVE_DEFAULT.test(type) || target.matches(NATIVE_CONTROL)) event.preventDefault();
	}

	/** An enabled toolbar has no listener for these events, thus it does not slow a scroll. */
	function guard(on: boolean) {
		if (on !== guarding) {
			guarding = on;
			for (const type of GUARDED) {
				if (on) root.addEventListener(type, block, { capture, passive: false });
				else root.removeEventListener(type, block, capture);
			}
		}
		// A press that is not over ends here: a stepper repeats while it is held, and a slider
		// follows the pointer.
		if (on && press && (press.target as Element).closest(DISABLED_SCOPE)) {
			press.target?.dispatchEvent(new PointerEvent('pointercancel', press));
			press = null;
		}
	}

	function trackPress(event: Event) {
		press = event.type === 'pointerdown' ? event : null;
		if (press) window.addEventListener('pointerup', trackPress, { capture, once: true });
	}

	const capture = true;
	root.addEventListener('focusin', handleFocusIn);
	root.addEventListener('keydown', handleKeyDown, capture);
	root.addEventListener('pointerdown', trackPress, capture);
	observer.observe(root, {
		childList: true,
		subtree: true,
		attributeFilter: ['tabindex', 'disabled', 'hidden', ...DISABLED_ATTRIBUTES]
	});
	// Styles can hide the tab stop without a change of the document. The first call comes after the
	// first layout, thus the toolbar does not force one while the page mounts.
	const resize = new ResizeObserver(() => {
		laidOut = true;
		sync();
	});
	resize.observe(root);

	return {
		sync,
		destroy() {
			observer.disconnect();
			resize.disconnect();
			root.removeEventListener('focusin', handleFocusIn);
			root.removeEventListener('keydown', handleKeyDown, capture);
			root.removeEventListener('pointerdown', trackPress, capture);
			guard(false);
		}
	};
}
