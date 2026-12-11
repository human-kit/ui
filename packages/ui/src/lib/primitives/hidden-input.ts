/**
 * Shared plumbing for the native `<input>` that stands in for a custom checkbox, switch or radio.
 *
 * The input is a sibling that comes right before the element with the role, never a child of it:
 * a focusable element inside a `role="checkbox"` is a nested interactive control (axe
 * `nested-interactive`), and assistive technology can reach it. Before the control, and with an
 * absolute position and no offsets, the input sits where the control starts, so the browser still
 * points its validation bubble at the control; and a `[data-checkbox-root] + label` selector of the
 * consumer still matches.
 */

// The style of the input is a literal in each template, so that it is part of the cloned markup
// instead of a write per instance:
// `position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;`
// Absolute with no offsets: the input keeps the static position, the start of the control that
// follows it, and it takes no room in the layout (not in a flex or grid flow either).

const RESET = Symbol('hk-form-reset');

type ResettableInput = HTMLInputElement & { [RESET]?: () => void };

const listeningDocuments = new WeakSet<Document>();

function handleReset(event: Event) {
	const form = event.target;
	if (!(form instanceof HTMLFormElement)) return;
	// The browser resets the native inputs after the `reset` event; read them afterwards.
	queueMicrotask(() => {
		for (const element of Array.from(form.elements)) {
			(element as ResettableInput)[RESET]?.();
		}
	});
}

/**
 * Runs `reset` after the form of `input` resets. One capture listener per document serves every
 * control, where a listener per control cost a closure and an effect for each of them.
 */
export function onFormReset(input: HTMLInputElement, reset: () => void) {
	(input as ResettableInput)[RESET] = reset;
	const ownerDocument = input.ownerDocument;
	if (listeningDocuments.has(ownerDocument)) return;
	listeningDocuments.add(ownerDocument);
	ownerDocument.addEventListener('reset', handleReset, true);
}

/** The hidden input of the control `root`: the element right before it. */
export function hiddenInputOf(root: Element | null | undefined): HTMLInputElement | null {
	const input = root?.previousElementSibling;
	return input instanceof HTMLInputElement ? input : null;
}

/** Focus that lands on the hidden input (a click on its `<label>`) belongs to the control. */
export function forwardHiddenInputFocus(event: FocusEvent) {
	const root = (event.currentTarget as Element | null)?.nextElementSibling;
	if (root instanceof HTMLElement) root.focus();
}

/** The click of the hidden input is an implementation detail: it must not reach the page. */
export function stopHiddenInputClick(event: MouseEvent) {
	event.stopPropagation();
}

type LabelRequest = {
	input: HTMLInputElement;
	fallbackId: string;
	set: (labelledBy: string | undefined) => void;
};

let labelRequests: LabelRequest[] = [];

function labelIdsOf(labels: HTMLLabelElement[], fallbackId: string): string | undefined {
	if (labels.length === 0) return undefined;
	return labels
		.map((label, index) => {
			if (!label.id)
				label.id = index === 0 ? `${fallbackId}-label` : `${fallbackId}-label-${index}`;
			return label.id;
		})
		.join(' ');
}

function resolveLabelRequests() {
	const requests = labelRequests;
	labelRequests = [];
	// One query per document for every control mounted in the same turn. `input.labels` walks the
	// whole document on each call, and a page of a thousand checkboxes paid it a thousand times.
	const byDocument = new Map<Document, Map<string, HTMLLabelElement[]>>();
	for (const { input, fallbackId, set } of requests) {
		if (!input.isConnected) continue;
		const ownerDocument = input.ownerDocument;
		let byFor = byDocument.get(ownerDocument);
		if (!byFor) {
			byFor = new Map();
			for (const label of Array.from(
				ownerDocument.querySelectorAll<HTMLLabelElement>('label[for]')
			)) {
				const list = byFor.get(label.htmlFor);
				if (list) list.push(label);
				else byFor.set(label.htmlFor, [label]);
			}
			byDocument.set(ownerDocument, byFor);
		}
		const labels = [...(byFor.get(input.id) ?? [])];
		const wrapping = input.closest('label');
		if (wrapping && !wrapping.htmlFor && !labels.includes(wrapping)) labels.unshift(wrapping);
		const labelledBy = labelIdsOf(labels, fallbackId);
		if (labelledBy) set(labelledBy);
	}
}

/**
 * Gives the control the names of the `<label>` elements of its hidden input, through `set`, as an
 * `aria-labelledby` value.
 *
 * `<label for>` names a labelable element, and an element with `role="checkbox"` is not one: the
 * documented `<label for={id}>` named only the hidden input, and the control itself had no name.
 * A label with no id gets one, made from `fallbackId`. The lookup waits for a microtask, so the
 * labels that the same render adds after the control count, and so every control of the render
 * shares one query.
 */
export function requestHiddenInputLabels(
	input: HTMLInputElement,
	fallbackId: string,
	set: (labelledBy: string | undefined) => void
) {
	if (labelRequests.length === 0) queueMicrotask(resolveLabelRequests);
	labelRequests.push({ input, fallbackId, set });
}

/** The key that presses a checkbox-like control, or `null` for any other key. */
export function pressKeyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
	if (event.key === 'Enter') return 'Enter';
	if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
	return null;
}

/**
 * Whether a `pointerover` / `pointerout` (or the mouse pair) crosses the edge of the element that
 * listens. The bubbling events stand in for `pointerenter` / `pointerleave`, which Svelte cannot
 * delegate: one listener at the root serves every control, instead of one for each of them.
 */
export function crossesBoundary(event: MouseEvent): boolean {
	const target = event.currentTarget as Node | null;
	const related = event.relatedTarget as Node | null;
	return !target || !related || !target.contains(related);
}
