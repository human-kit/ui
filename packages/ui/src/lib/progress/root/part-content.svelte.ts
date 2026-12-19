import type { Snippet } from 'svelte';
import { browser } from '../../internal/environment.js';
import { hostContent } from '../../primitives/content-host.svelte.js';
import type { ProgressPart } from './part.js';

/**
 * The only child of the client element of a progress part: its content, then, for a part that
 * no root syncs (the root itself, or a part under a context made elsewhere), the effect that
 * syncs its element (see `syncedContent`, which this is, but for the parts of a root).
 */
function partContentClient(anchor: ChildNode, getPart: () => ProgressPart) {
	(hostContent as unknown as (anchor: ChildNode, getPart: () => ProgressPart) => void)(
		anchor,
		getPart
	);
	const part = getPart();
	if (part.registry) return;
	$effect.pre(() => {
		void part.sync;
	});
}

/** See `partContentClient`. Typed as a snippet, so that `{@render}` takes it. */
export const partContent = (browser ? partContentClient : hostContent) as unknown as Snippet<
	[ProgressPart]
>;
