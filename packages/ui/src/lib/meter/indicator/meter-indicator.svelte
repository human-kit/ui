<script lang="ts" module>
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS } from '../../progress/root/part.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { fillStyle, MeterPart } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>(PART_PROPS);

	class IndicatorPart extends MeterPart {
		override get baseStyle() {
			return fillStyle(this.meter.orientation, this.meter.percent);
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useMeterContext } from '../root/context.js';
	import type { MeterIndicatorProps } from '../types.js';

	/**
	 * Meter.Indicator — the part of the range from `min` to the value.
	 *
	 * It sizes itself: the width from the start edge of a horizontal track, and the height from
	 * the bottom of a vertical one. The start edge follows the direction of the text.
	 */
	const props: MeterIndicatorProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new IndicatorPart(
		props.valueOf() as Record<string | symbol, unknown>,
		useMeterContext('Meter.Indicator'),
		OWN_PROPS,
		{ 'data-meter-indicator': 'true' }
	);
	const render = browser ? clientIndicator : serverDiv;
</script>

{#snippet clientIndicator(part: IndicatorPart)}
	<div data-meter-indicator="true" data-orientation="horizontal" data-status="optimum">
		{@render partContent(part)}
	</div>
{/snippet}

{@render render(part)}
