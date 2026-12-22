<script lang="ts">
	import { Button } from '../../button/index.js';
	import { CAROUSEL_GO_TO, localize } from '../../internal/localized-strings.js';
	import { getSlideTriggersContext } from '../slide-triggers/context.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselSlideTriggerProps } from '../types.js';

	/**
	 * Carousel.SlideTrigger — the button that goes to one slide.
	 *
	 * Put it in `Carousel.SlideTriggers`. It has no content of its own: your CSS draws a dot, or its
	 * children are a thumbnail.
	 */
	let {
		index,
		element = $bindable<HTMLButtonElement | null>(null),
		style,
		onclick,
		...restProps
	}: CarouselSlideTriggerProps = $props();

	const carousel = useCarouselState('Carousel.SlideTrigger');
	const group = getSlideTriggersContext();
	const tab = $derived(group?.tabs ?? false);
	const current = $derived(carousel.stop === index);

	// How much this is the current stop, from the progress of the root: `1` at the stop, and `0` at
	// the next one. The last term is the way from the last stop of a loop to the first one. It is
	// only CSS: no script runs for it in a movement.
	const currentStyle = $derived.by(() => {
		if (!carousel.options.props.progress) return style;
		const at = carousel.stopIndex(index);
		const progress = 'var(--carousel-progress)';
		return (
			`--carousel-current:max(0,min(${at + 1} - ${progress},${progress} - ${at - 1}),` +
			`${progress} - ${at + carousel.stops.length - 1})${style ? `;${style}` : ''}`
		);
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) carousel.select(index, { reason: 'slide-trigger', event });
	}
</script>

<Button.Root
	aria-label={localize(carousel.locale, CAROUSEL_GO_TO, { position: index + 1 })}
	{...restProps}
	style={currentStyle}
	bind:element
	role={tab ? 'tab' : undefined}
	tabindex={tab && !current ? -1 : undefined}
	aria-selected={tab ? current : undefined}
	aria-current={!tab && current ? 'true' : undefined}
	aria-controls={tab ? carousel.slideId(index) : carousel.viewportId}
	disabled={carousel.disabled}
	data-carousel-slide-trigger={index}
	data-current={current || undefined}
	onclick={handleClick}
/>
