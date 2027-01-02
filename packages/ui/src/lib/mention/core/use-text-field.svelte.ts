import { onDestroy, untrack } from 'svelte';
import type { MentionContext } from '../root/context.js';
import { onFormReset } from '../../primitives/form-reset.js';
import { MentionTextField, type MentionTextFieldOptions } from './text-field.svelte.js';

/**
 * Connects a native field to the root: the adapter of the controller, the state for
 * `Mention.Highlight`, the value from outside, and a new position of the suggestions when the
 * field changes size. Call it during the setup of `Mention.Input` or `Mention.Textarea`.
 */
export function useMentionTextField(
	ctx: MentionContext,
	options: () => MentionTextFieldOptions,
	writeValue: (value: string) => void,
	getElement: () => HTMLInputElement | HTMLTextAreaElement | null
): MentionTextField {
	const host = new MentionTextField(ctx, options, writeValue);

	// A value from outside: a parent that sets `value`.
	$effect.pre(() => {
		const { value } = options();
		host.syncValue(value);
	});

	$effect(() => {
		const element = getElement();
		host.element = element;
		if (!element) return;
		onFormReset(element, () => host.reset());
		const clipboard = ['copy', 'cut', 'paste', 'dragstart', 'drop'] as const;
		for (const type of clipboard)
			element.addEventListener(type, host.handleClipboard as EventListener);
		const disconnect = ctx.controller.connect(host);
		untrack(() => ctx.setTextField(host));
		let observer: ResizeObserver | undefined;
		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(() => ctx.controller.reposition());
			observer.observe(element);
		}
		return () => {
			observer?.disconnect();
			for (const type of clipboard)
				element.removeEventListener(type, host.handleClipboard as EventListener);
			disconnect();
			untrack(() => {
				if (ctx.textField === host) ctx.setTextField(null);
			});
		};
	});

	// A value from outside, such as an empty one after a send, can take the mention away. It opens
	// no suggestions: the user did not type it.
	$effect(() => {
		void host.text;
		untrack(() => {
			if (ctx.controller.match) ctx.controller.update();
		});
	});

	// The Highlight part reads the field during the server render too.
	untrack(() => ctx.setTextField(host));

	onDestroy(() => host.destroy());
	return host;
}
