<script lang="ts">
	import { Button } from '../../button/index.js';
	import { CAROUSEL_GO_TO, localize } from '../../internal/localized-strings.js';
	import { getIndicatorsContext } from '../indicators/context.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselIndicatorProps } from '../types.js';

	/**
	 * Carousel.Indicator — the button that goes to one slide.
	 *
	 * Put it in `Carousel.Indicators`. It has no content of its own: your CSS draws a dot, or its
	 * children are a thumbnail.
	 */
	let {
		index,
		element = $bindable<HTMLButtonElement | null>(null),
		onclick,
		...restProps
	}: CarouselIndicatorProps = $props();

	const carousel = useCarouselState('Carousel.Indicator');
	const group = getIndicatorsContext();
	const tab = $derived(group?.tabs ?? false);
	const current = $derived(carousel.stop === index);

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) carousel.select(index, { reason: 'indicator', event });
	}
</script>

<Button.Root
	aria-label={localize(carousel.locale, CAROUSEL_GO_TO, { position: index + 1 })}
	{...restProps}
	bind:element
	role={tab ? 'tab' : undefined}
	tabindex={tab && !current ? -1 : undefined}
	aria-selected={tab ? current : undefined}
	aria-current={!tab && current ? 'true' : undefined}
	aria-controls={tab ? carousel.slideId(index) : carousel.viewportId}
	disabled={carousel.disabled}
	data-carousel-indicator={index}
	data-current={current || undefined}
	onclick={handleClick}
/>
