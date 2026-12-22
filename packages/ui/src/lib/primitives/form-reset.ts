/**
 * The reset of a form, for the controls that keep their value in state.
 *
 * The browser writes the default of each native field after the handlers of the `reset` event.
 * State that a handler writes then loses to that write, and Svelte does not write the field again,
 * because its state did not change. A microtask is no way around it: after a press on the button
 * the microtasks run between two handlers, before the browser writes. Only a call to
 * `form.reset()` leaves them for after it.
 *
 * Thus the native fields of a control keep what they hold through the reset, and the control goes
 * back to its first value in a task after it. By then each handler had its chance to stop the event.
 */

const RESET = Symbol('hk-form-reset');

type Owner = Element & { [RESET]?: () => void };

const ownerOf = (node: Owner | null): Owner | null =>
	!node || node[RESET] ? node : ownerOf(node.parentElement);

function handleReset(event: Event) {
	const form = event.target as HTMLFormElement;
	if (!form.elements) return;

	const target = event.currentTarget!;
	const controls = new Set(
		Array.from(form.querySelectorAll<Owner>('*')).filter((node) => node[RESET])
	);
	// A `<select>` has no default of its own: Svelte writes the one of each option.
	const fields = (Array.from(form.elements) as HTMLInputElement[]).filter((field) => {
		// The `form` attribute can put a field in the form from another place.
		const owner = ownerOf(field);
		if (owner) controls.add(owner);
		return owner && 'defaultValue' in field && field.type !== 'file';
	});
	const defaults = fields.map((field) => [field.defaultValue, field.defaultChecked] as const);
	const hold = () => {
		for (const field of fields) {
			field.defaultValue = field.value;
			field.defaultChecked = field.checked;
		}
	};
	hold();
	// Again at the end of the event, for what a handler of the page wrote.
	target.addEventListener('reset', hold);

	setTimeout(() => {
		target.removeEventListener('reset', hold);
		// A default writes the field too, and a radio clears the others: the values go after all of
		// the defaults.
		const values = fields.map((field) => [field.value, field.checked] as const);
		fields.forEach((field, index) => {
			[field.defaultValue, field.defaultChecked] = defaults[index];
		});
		fields.forEach((field, index) => {
			[field.value, field.checked] = values[index];
		});
		if (!event.defaultPrevented) for (const control of controls) control[RESET]!();
	});
}

/**
 * Runs `reset` after the reset of the form that `element` is in, or that a field in it belongs to.
 * It is also an action: `use:onFormReset={reset}`. One listener for each window or shadow root
 * serves all of the controls, and an element that goes away takes its `reset` with it.
 */
export function onFormReset(element: Element, reset: () => void) {
	(element as Owner)[RESET] = reset;
	// A part can get its element before the element is in the document.
	queueMicrotask(() => {
		const root = element.getRootNode() as Document;
		// The window comes before the listener of Svelte on the document, which reads the defaults.
		// The same listener a second time adds nothing.
		(root.defaultView ?? root).addEventListener('reset', handleReset, true);
	});
}
