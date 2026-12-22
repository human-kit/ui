import { isRtl } from '../../internal/rtl.js';
import { trackInteractionModality } from '../../primitives/input-modality.js';
import type { ToolbarOrientation } from '../types.js';

const FOCUSABLE =
	'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex]';
// An item of a group that has its own roving focus. Its `-1` says "not the tab stop now". On any
// other element it says "not a tab stop" (the stepper of a number field, a hidden input).
const ROVING_ITEM = '[data-toggle-root],[role="radio"],[role="tab"]';
// The nearest of these holds the element. A popup rendered in place owns its own focus.
const SCOPE =
	'[role="toolbar"],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[role="grid"],[role="tree"]';
const DISABLED_SCOPE = '[data-toolbar-root][data-disabled],[data-toolbar-group][data-disabled]';
// A screen reader reads the first one, and the styles of most controls use the second one.
const DISABLED_ATTRIBUTES = ['aria-disabled', 'data-disabled'];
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
 * It listens in the capture phase, thus the arrow keys reach the toolbar before a group or a
 * trigger inside, which then sees a prevented event and does nothing.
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
		const found = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
			(element) =>
				element.closest(SCOPE) === root &&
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
			const disabled = element.closest(DISABLED_SCOPE) !== null;
			for (const { name, items } of held) {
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
		if (index < 0 || event.defaultPrevented || event.isComposing) return;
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

		event.preventDefault();
		trackInteractionModality(event, target);
		if (!next || next === target) return;
		next.focus();
		// The same as `Tab` into the field: one more arrow key goes past the text.
		if (isTextField(next)) next.select();
	}

	/** Stops the activation of an item in a disabled toolbar or group. */
	function guard(event: Event) {
		if (!(event.target as Element).closest(DISABLED_SCOPE)) return;
		if (event.type === 'keydown') {
			const { key } = event as KeyboardEvent;
			if (event.defaultPrevented || key === 'Tab' || key === 'Escape') return;
		}
		event.preventDefault();
		event.stopImmediatePropagation();
	}

	const guarded = ['keydown', 'click', 'pointerdown', 'mousedown', 'beforeinput'];
	const capture = true;
	root.addEventListener('focusin', handleFocusIn);
	root.addEventListener('keydown', handleKeyDown, capture);
	for (const type of guarded) root.addEventListener(type, guard, capture);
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
			for (const type of guarded) root.removeEventListener(type, guard, capture);
		}
	};
}
