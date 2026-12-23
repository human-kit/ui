<script lang="ts" module>
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS } from '../../progress/root/part.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { MeterPart, TEMPLATE_STATE } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>(PART_PROPS);

	const TRACK_STYLE = 'position: relative; overflow: hidden;';
	const TEMPLATE = { ...TEMPLATE_STATE, style: TRACK_STYLE };

	class TrackPart extends MeterPart {
		override get templateAttributes() {
			return TEMPLATE;
		}
		override get baseStyle() {
			return TRACK_STYLE;
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useMeterContext } from '../root/context.js';
	import type { MeterTrackProps } from '../types.js';

	/**
	 * Meter.Track — the full range. The indicator, or the segments, fill a part of it.
	 */
	const props: MeterTrackProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new TrackPart(
		props.valueOf() as Record<string | symbol, unknown>,
		useMeterContext('Meter.Track'),
		OWN_PROPS,
		{ 'data-meter-track': 'true' }
	);
	const render = browser ? clientTrack : serverDiv;
</script>

{#snippet clientTrack(part: TrackPart)}
	<div
		data-meter-track="true"
		data-orientation="horizontal"
		data-status="optimum"
		style="position: relative; overflow: hidden;"
	>
		{@render partContent(part)}
	</div>
{/snippet}

{@render render(part)}
