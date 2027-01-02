import { untrack } from 'svelte';

/**
 * Renders an element while `shown()` is true, and takes it away while it is false: the same as
 * `{#if shown()}{@render render()}{/if}` in a client snippet, without the block.
 *
 * The block brings the branch code of Svelte into the bundle, its hydration code too: more code
 * than a small part (an avatar fallback) has. Here it is a derived and one effect that follows it,
 * renders the element before its anchor, and removes it again.
 *
 * Hydration. When the server rendered the element, hydration hands it over as the anchor: the
 * first run takes it with its content, even when it does not show anymore (an image that loaded
 * before hydration), so that hydration goes on after it, and the next run removes it. When the
 * server did not render it (`serverShown` false), the first run renders it after hydration.
 *
 * @param anchor The anchor that Svelte gives to the snippet that calls this function.
 * @param shown Whether the element shows. Read in an effect.
 * @param render Renders the element before an anchor: a client snippet of the part.
 * @param element The element that `render` rendered, once it did.
 * @param serverShown Whether the server rendered the element.
 * @param serverAttribute An attribute of the element. It finds the element of the server behind
 * an empty comment.
 */
export function renderWhile(
	anchor: Node,
	shown: () => boolean,
	render: (anchor: Node) => void,
	element: () => Element | null,
	serverShown: boolean,
	serverAttribute?: string
) {
	// While hydrating, the anchor is the element of the server, or a comment before it, from a
	// dynamic component around it (`<Avatar.Fallback>`): the one that opens its block, or, before
	// Svelte 5.52, an empty one. A client anchor is an empty comment or text too, but no element
	// of this part comes after it.
	const next = anchor.nodeType === 8 ? (anchor.nextSibling as Element | null) : null;
	const wrapped =
		next &&
		((anchor as Comment).data === '[' || (serverAttribute && next.hasAttribute?.(serverAttribute)));
	const server = wrapped ? next : anchor;
	let claim = server.nodeType === 1;
	let first = true;
	let before = anchor;
	let removeClaimed = $state(false);
	// A derived: the element goes when the answer changes, not on each change that `shown` reads.
	const show = $derived.by(shown);
	$effect.pre(() => {
		void removeClaimed;
		const firstRun = first;
		first = false;
		if (!show && !claim) return;
		let node: Element | null = null;
		const run = () => {
			render(before);
			node = element();
		};
		if (claim) {
			claim = false;
			untrack(run);
			// The element goes on a later run: the next one renders before a node of its own.
			const mark = (before = anchor.ownerDocument!.createTextNode(''));
			(node as Element | null)?.after(mark);
			if (!show) untrack(() => (removeClaimed = true));
		} else if (firstRun && !serverShown) {
			// Hydration may be under way, with no element of the server here.
			$effect(() => untrack(run));
		} else {
			untrack(run);
		}
		return () => (node as Element | null)?.remove();
	});
}
