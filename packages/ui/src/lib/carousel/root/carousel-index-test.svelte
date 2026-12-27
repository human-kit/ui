<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Carousel } from '../index.js';
	import type { CarouselContext } from '../types.js';

	type Props = Pick<
		ComponentProps<typeof Carousel.Root>,
		'align' | 'controlledIndex' | 'loop' | 'moveBy' | 'orientation' | 'slidesPerView'
	> & {
		virtual?: boolean;
		dir?: 'ltr' | 'rtl';
		/** The first index of the parent. */
		first?: number;
	};

	let { virtual = false, dir = 'ltr', first = 0, controlledIndex, ...root }: Props = $props();

	const slides = Array.from({ length: 9 }, (_, index) => ({ id: `s${index}` }));
	// svelte-ignore state_referenced_locally
	let index = $state(first);
	let context = $state<CarouselContext>();
	let reasons = $state<string[]>([]);
</script>

<div {dir} style="margin:24px;width:300px;font:12px/16px sans-serif">
	<Carousel.Root
		aria-label="Photos"
		{...root}
		{controlledIndex}
		bind:index={
			() => index,
			(next) => {
				if (!controlledIndex) index = next!;
			}
		}
		bind:context
		onChange={(next, { reason }) => {
			reasons.push(reason);
			if (controlledIndex) index = next;
		}}
	>
		<Carousel.Viewport data-testid="viewport" style="height:200px">
			{#if virtual}
				<Carousel.VirtualItems items={slides}>
					{#snippet children(slide, position)}
						<Carousel.Item index={position} data-slide={slide.id}>{slide.id}</Carousel.Item>
					{/snippet}
				</Carousel.VirtualItems>
			{:else}
				{#each slides as slide (slide.id)}
					<Carousel.Item data-slide={slide.id}>{slide.id}</Carousel.Item>
				{/each}
			{/if}
		</Carousel.Viewport>
		<Carousel.Previous data-testid="previous">Previous</Carousel.Previous>
		<Carousel.Next data-testid="next">Next</Carousel.Next>
		<!-- A trigger for each slide, also for the ones that are not a stop. -->
		<div role="group" aria-label="Photos">
			{#each slides as slide, position (slide.id)}
				<Carousel.SlideTrigger index={position}>{position}</Carousel.SlideTrigger>
			{/each}
		</div>
		<Carousel.Status data-testid="status" />
	</Carousel.Root>
</div>
<output data-testid="bound">{index}</output>
<output data-testid="context">{context?.index}</output>
<output data-testid="reasons">{reasons.join(' ')}</output>
<button type="button" data-testid="set-last" onclick={() => (index = 8)}>Set</button>
<button type="button" data-testid="scroll-to-last" onclick={() => context?.scrollTo(8)}>Go</button>
