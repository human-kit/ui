<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ProgressPart, PART_PROPS, TEMPLATE_STATE } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'style', 'data-progress-track']);

	const TRACK_STYLE = 'position: relative; overflow: hidden;';
	const TEMPLATE = Object.freeze({ ...TEMPLATE_STATE, style: TRACK_STYLE });

	class TrackPart extends ProgressPart {
		override get templateAttributes() {
			return TEMPLATE;
		}

		override get attributes() {
			const attributes = super.attributes;
			const style = this.props.style;
			attributes.style = style ? `${TRACK_STYLE} ${style}` : TRACK_STYLE;
			return attributes;
		}
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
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
	const part = new TrackPart(props, useProgressContext('Progress.Track'), OWN_PROPS, {
		'data-progress-track': 'true'
	});
	// The root syncs the element of a part that it registered (see `PartRegistry`).
	const render = BROWSER ? (part.registry ? clientTrack : syncedTrack) : serverDiv;
</script>

{#snippet clientTrack(part: TrackPart)}
	<div
		data-progress-track="true"
		data-orientation="horizontal"
		data-progressing="true"
		style="position: relative; overflow: hidden;"
	>
		{@render hostContent(part)}
	</div>
{/snippet}

{#snippet syncedTrack(part: TrackPart)}
	<div
		data-progress-track="true"
		data-orientation="horizontal"
		data-progressing="true"
		style="position: relative; overflow: hidden;"
		data-sync={part.sync}
	>
		{@render hostContent(part)}
	</div>
{/snippet}

{@render render(part)}
