import { untrack, type Snippet } from 'svelte';
import { browser } from '../internal/environment.js';

/** The state of a part that renders its content through `hostContent`. */
export interface ContentHost {
	/** The snippet to render, read in an effect: a different snippet later is rendered too. */
	readonly content: Snippet<[never]> | undefined;
	/**
	 * Called with the element that holds the content before the snippet renders (and before the
	 * template effect of the element runs), and with `null` when the content goes away. Then
	 * `from` is the element that held it: a part that switches its element can get the new one
	 * before the old one goes.
	 */
	connect(element: Element | null, from?: Element): void;
}

/**
 * Renders the `children` of a part that a page mounts by the hundred (a button, a toggle, a
 * tab), as `<button ...>{@render hostContent(state)}</button>`, where the render tag is the only
 * child of the element. The snippet gets `state` as its argument.
 *
 * `{@render children?.(state)}` is a block per element, with a branch and the maps that track
 * it, because the snippet can change: a sixth of the mount time and of the memory of a button.
 * Rendered from a constant, the call is static, but a different snippet passed later was not
 * rendered. This is a static call too, and it renders the snippet inside the one effect that the
 * part pays for anyway: the effect that hands the element to the part (and to `bind:element`).
 * The effect reads the snippet, so a different one renders in its place; an inline snippet,
 * which cannot change, gives it nothing to track.
 *
 * On the server, it renders the snippet as `{@render}` does.
 */
function hostContentClient(anchor: ChildNode, getState: () => ContentHost) {
	const state = getState();
	const element = anchor.parentNode as Element;
	let rendered = false;
	$effect.pre(() => {
		const snippet = state.content as ((anchor: ChildNode, arg: () => unknown) => void) | undefined;
		untrack(() => {
			if (rendered) {
				// A different snippet: its effects are already destroyed, so only the nodes remain.
				element.textContent = '';
				anchor = element.appendChild(element.ownerDocument.createComment(''));
			}
			rendered = true;
			state.connect(element);
			// The same call that `{@render}` makes: the anchor, then each argument as a getter.
			snippet?.(anchor, getState);
		});
		return () => state.connect(null, element);
	});
}

function hostContentServer(renderer: unknown, state: ContentHost) {
	(state.content as ((renderer: unknown, arg: ContentHost) => void) | undefined)?.(renderer, state);
}

/** See `hostContentClient`. Typed as a snippet, so that `{@render}` takes it. */
export const hostContent = (browser ? hostContentClient : hostContentServer) as unknown as Snippet<
	[ContentHost]
>;
