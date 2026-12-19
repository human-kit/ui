import type { Snippet } from 'svelte';
import { browser } from '../internal/environment.js';
import { hostContent } from './content-host.svelte.js';
import type { ElementPart } from './element-part.js';

/**
 * The only child of the client element of an `ElementPart`, as `{@render syncedContent(part)}`:
 * its content (see `hostContent`), then the effect that syncs the element (see `sync`).
 *
 * The same as reading `sync` from an attribute of the template (`data-sync={part.sync}`), for
 * the same cost at mount, without the attribute code of Svelte in the bundle of an app whose
 * template sets no other dynamic attribute.
 */
function syncedContentClient(anchor: ChildNode, getPart: () => ElementPart) {
	(hostContent as unknown as (anchor: ChildNode, getPart: () => ElementPart) => void)(
		anchor,
		getPart
	);
	const part = getPart();
	$effect.pre(() => {
		void part.sync;
	});
}

/** See `syncedContentClient`. Typed as a snippet, so that `{@render}` takes it. */
export const syncedContent = (browser ? syncedContentClient : hostContent) as unknown as Snippet<
	[ElementPart]
>;
