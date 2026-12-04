<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'style', 'data-progress-track']);

	class TrackPart extends ProgressPart {
		override get attributes() {
			const attributes = super.attributes;
			const style = this.props.style;
			attributes.style = `position: relative; overflow: hidden;${style ? ` ${style}` : ''}`;
			return attributes;
		}
	}
</script>

<script lang="ts">
	import { ssr } from '../../internal/environment.js';
	import type { ProgressTrackProps } from '../types.js';
	import { useProgressContext } from '../root/context.js';

	/**
	 * Progress.Track — the full length of the task. The indicator fills a part of it.
	 *
	 * It is `position: relative` with `overflow: hidden`, thus the indicator takes its place in
	 * it with an inset, and an animated indeterminate indicator stays in it.
	 */
	const props: ProgressTrackProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new TrackPart(props, useProgressContext('Progress.Track'), OWN_PROPS);
	const render = ssr ? serverTrack : clientTrack;
</script>

{#snippet clientTrack(part: TrackPart)}
	<div data-progress-track={part.sync}>{@render hostContent(part)}</div>
{/snippet}

{#snippet serverTrack(part: TrackPart)}
	<div {...part.serverAttributes} data-progress-track="true">
		{@render (part.content as Snippet | undefined)?.()}
	</div>
{/snippet}

{@render render(part)}
