<script lang="ts" module>
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS } from '../../progress/root/part.js';
	import { getProgressPercent } from '../../progress/root/progress-utils.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { MeterPart } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'from', 'to']);

	class SegmentPart extends MeterPart {
		declare readonly props: { from: number; to: number } & Record<string | symbol, unknown>;

		get percent() {
			return getProgressPercent(this.meter.value, this.props.from, this.props.to);
		}
		override get baseStyle() {
			return `--meter-segment-percent: ${this.percent}%;`;
		}
		override get attributes() {
			const percent = this.percent;
			return {
				...super.attributes,
				'data-filled': percent === 100 || undefined,
				'data-partial': (percent > 0 && percent < 100) || undefined
			};
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useMeterContext } from '../root/context.js';
	import type { MeterSegmentProps } from '../types.js';

	/**
	 * Meter.Segment — a piece of the track, from one value to another one.
	 *
	 * It takes its place from your layout, such as a flex track with a gap. It is filled when the
	 * value reaches `to`.
	 */
	const props: MeterSegmentProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new SegmentPart(
		props.valueOf() as Record<string | symbol, unknown>,
		useMeterContext('Meter.Segment'),
		OWN_PROPS,
		{ 'data-meter-segment': 'true' }
	);
	const render = browser ? clientSegment : serverDiv;
</script>

{#snippet clientSegment(part: SegmentPart)}
	<div data-meter-segment="true" data-orientation="horizontal" data-status="optimum">
		{@render partContent(part)}
	</div>
{/snippet}

{@render render(part)}
