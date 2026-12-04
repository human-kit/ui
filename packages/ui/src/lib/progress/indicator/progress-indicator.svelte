<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'style', 'data-progress-indicator']);

	class IndicatorPart extends ProgressPart {
		override get attributes() {
			const attributes = super.attributes;
			const percent = this.progress.percent;
			const style = this.props.style;
			const size =
				percent === null
					? ''
					: this.progress.orientation === 'vertical'
						? `position: absolute; inset-inline: 0; bottom: 0; height: ${percent}%;`
						: `position: absolute; inset-block: 0; inset-inline-start: 0; width: ${percent}%;`;
			attributes.style = `${size}${style ? ` ${style}` : ''}`;
			return attributes;
		}
	}
</script>

<script lang="ts">
	import { ssr } from '../../internal/environment.js';
	import type { ProgressIndicatorProps } from '../types.js';
	import { useProgressContext } from '../root/context.js';

	/**
	 * Progress.Indicator — the part of the track that the task has done.
	 *
	 * It sizes itself to the percentage: the width from the start edge of a horizontal track, and
	 * the height from the bottom of a vertical one. The start edge follows the direction of the
	 * text, thus a right-to-left page fills from the right. An indeterminate progress gets no
	 * size: your CSS animates it.
	 */
	const props: ProgressIndicatorProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new IndicatorPart(props, useProgressContext('Progress.Indicator'), OWN_PROPS);
	const render = ssr ? serverIndicator : clientIndicator;
</script>

{#snippet clientIndicator(part: IndicatorPart)}
	<div data-progress-indicator={part.sync}>{@render hostContent(part)}</div>
{/snippet}

{#snippet serverIndicator(part: IndicatorPart)}
	<div {...part.serverAttributes} data-progress-indicator="true">
		{@render (part.content as Snippet | undefined)?.()}
	</div>
{/snippet}

{@render render(part)}
