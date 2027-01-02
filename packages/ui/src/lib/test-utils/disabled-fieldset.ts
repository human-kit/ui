import { flushSync, mount, unmount, type Component } from 'svelte';
import { onTestFinished } from 'vitest';

/** Mounts a component in a `<fieldset disabled>`, and removes it at the end of the test. */
export function mountInDisabledFieldset<Props extends Record<string, unknown>>(
	component: Component<Props>,
	props: Props
): HTMLFieldSetElement {
	const fieldset = document.body.appendChild(document.createElement('fieldset'));
	fieldset.disabled = true;
	const app = mount(component, { target: fieldset, props });
	flushSync();
	onTestFinished(async () => {
		await unmount(app);
		fieldset.remove();
	});
	return fieldset;
}
