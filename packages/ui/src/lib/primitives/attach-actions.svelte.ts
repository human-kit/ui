import { untrack } from 'svelte';
import type { ActionReturn } from 'svelte/action';
import type { Attachment } from 'svelte/attachments';

type Use = <Node extends HTMLElement, Options>(
	action: (node: Node, options: Options) => ActionReturn<Options> | void,
	options?: () => Options
) => void;

/**
 * An attachment that runs several actions on one element, in the order of the calls to `use`.
 *
 * An attachment that reads its options starts again when one changes: the focus moves, the scroll
 * lock goes off and on. Here each action starts one time, and new options go to its `update`.
 *
 * An action with options holds two effects with `use:`, and one here, but the attachment itself
 * holds two more. Thus it is for an element with three actions or more: for one, `use:` costs less.
 */
export function attachActions(setup: (use: Use) => void): Attachment<HTMLElement> {
	return (node) => {
		const ends: Array<() => void> = [];
		untrack(() =>
			setup((action, options) => {
				const running = action(node as Parameters<typeof action>[0], options?.() as never);
				if (!running) return;
				const { update, destroy } = running;
				if (update && options) {
					let started = false;
					// Before the effects of the components, as an action.
					$effect.pre(() => {
						const next = options();
						if (started) update(next);
						started = true;
					});
				}
				if (destroy) ends.push(destroy);
			})
		);
		return () => ends.forEach((end) => end());
	};
}
