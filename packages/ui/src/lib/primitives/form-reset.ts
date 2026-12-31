import { untrack } from 'svelte';
import { flushNow } from './flush-now.svelte.js';

/**
 * The reset of a form, for the controls that keep their value in state.
 *
 * The browser writes the default of each native field after the handlers of the `reset` event.
 * State that a handler writes then loses to that write, and Svelte does not write the field again,
 * because its state did not change. A microtask is no way around it: after a press on the button
 * the microtasks run between two handlers, before the browser writes.
 *
 * Thus the controls go back at the end of the event, and the browser gets the first value to write:
 * each native field of a control has it as its default until the next task. The values are right in
 * the line after `form.reset()`, as they are with a native field.
 */

const RESET = Symbol('hk-form-reset');
/** On a part that has a state to reset, and fields in it that are not its own. */
const CONTAINS = Symbol('hk-form-reset-contains');

type Owner = Element & { [RESET]?: () => void; [CONTAINS]?: boolean };

/** The defaults of the page, for the fields that have a different one during a reset. */
const defaults = new Map<HTMLInputElement, readonly [string, boolean]>();

const ownerOf = (node: Owner | null): Owner | null =>
	!node || node[RESET] ? node : ownerOf(node.parentElement);

/** Makes the browser write the value that each field of a control has now. */
function hold(form: HTMLFormElement) {
	for (const field of Array.from(form.elements) as HTMLInputElement[]) {
		// A `<select>` has no default of its own: Svelte writes the one of each option.
		const owner = ownerOf(field);
		if (!owner || owner[CONTAINS] || !('defaultValue' in field) || field.type === 'file') continue;
		// A second reset in the same task finds the value of the first one here.
		if (!defaults.has(field)) defaults.set(field, [field.defaultValue, field.defaultChecked]);
		field.defaultValue = field.value;
		field.defaultChecked = field.checked;
	}
}

function giveDefaultsBack() {
	// A default writes the field too, and a radio clears the others: the values go after all of the
	// defaults.
	const values = Array.from(defaults, ([field]) => [field, field.value, field.checked] as const);
	for (const [field, saved] of defaults) [field.defaultValue, field.defaultChecked] = saved;
	for (const [field, value, checked] of values) [field.value, field.checked] = [value, checked];
	defaults.clear();
}

function handleReset(event: Event) {
	const form = event.target as HTMLFormElement;
	if (!form.elements) return;

	const root = event.currentTarget!;
	// The `form` attribute can put a field in the form from another place.
	const controls = new Set(
		[...form.querySelectorAll('*'), ...Array.from(form.elements, ownerOf)].filter(
			(node): node is Required<Owner> => !!(node as Owner | null)?.[RESET]
		)
	);
	const holdForm = () => hold(form);
	const finish = () => {
		if (event.defaultPrevented) return;
		// An effect that resets a form does not depend on the state of the controls.
		untrack(() => {
			for (const control of controls) control[RESET]();
			controls.clear();
			flushNow();
		});
		holdForm();
	};

	// Svelte reads the defaults between two handlers. A handler of the page can also write a value,
	// and stop the event before it gets to the last handler.
	holdForm();
	form.addEventListener('reset', holdForm, { once: true });
	root.addEventListener('reset', finish, { once: true });

	setTimeout(() => {
		form.removeEventListener('reset', holdForm);
		root.removeEventListener('reset', finish);
		if (controls.size) finish();
		giveDefaultsBack();
	});
}

/**
 * Runs `reset` in the reset of the form that `element` is in, or that a field in it belongs to.
 * Call it in the setter of a `bind:this`, which costs no effect. One listener for each window or shadow root
 * serves all of the controls, and an element that goes away takes its `reset` with it.
 *
 * With `ownsFields` at `false`, the browser resets the native fields in the element.
 */
export function onFormReset(element: Element, reset: () => void, ownsFields = true) {
	(element as Owner)[RESET] = reset;
	(element as Owner)[CONTAINS] = !ownsFields;
	// A part can get its element before the element is in the document.
	queueMicrotask(() => {
		const root = element.getRootNode() as Document;
		// The window comes before the listener of Svelte on the document, which reads the defaults.
		// The same listener a second time adds nothing.
		(root.defaultView ?? root).addEventListener('reset', handleReset, true);
	});
}
