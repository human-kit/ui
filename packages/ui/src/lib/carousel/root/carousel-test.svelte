<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Carousel } from '../index.js';
	import type { CarouselChangeDetails, CarouselContext } from '../types.js';
	import type { Log } from '../../test-utils/carousel.js';

	type Slide = { id: string; size?: number; height?: number };

	type Props = Omit<
		ComponentProps<typeof Carousel.Root>,
		'children' | 'context' | 'element' | 'onChange' | 'onChangeEnd'
	> & {
		/** The slides, or their number. */
		slides?: number | Slide[];
		/** Render them with `Carousel.VirtualItems`. */
		virtual?: boolean;
		overscan?: number;
		estimateSize?: (item: Slide, index: number) => number;
		/** The size of the viewport on each axis. */
		width?: number;
		height?: number;
		viewportStyle?: string;
		/** CSS of the page, for the elements of the carousel. */
		css?: string;
		dir?: 'ltr' | 'rtl';
		indicators?: 'buttons' | 'tabs' | 'none';
		/** Put the slide triggers before the slides. */
		indicatorsFirst?: boolean;
		autoplay?: Partial<ComponentProps<typeof Carousel.Autoplay>> | null;
		/** Put a link and an input in each slide. */
		controls?: boolean;
		/** Refuse each change, with `controlledIndex`. */
		refuse?: boolean;
		shown?: boolean;
		/** Take the carousel off the layout, as a closed tab does. */
		hidden?: boolean;
		log?: Log;
	};

	let {
		slides = 5,
		virtual = false,
		overscan,
		estimateSize,
		width = 300,
		height = 200,
		viewportStyle = '',
		css = '',
		dir = 'ltr',
		indicators = 'buttons',
		indicatorsFirst = false,
		autoplay = null,
		controls = false,
		refuse = false,
		shown = true,
		hidden = false,
		log = { changes: [], ends: [], clicks: 0 },
		index = $bindable(),
		...root
	}: Props = $props();

	let list = $derived<Slide[]>(
		typeof slides === 'number'
			? Array.from({ length: slides }, (_, slide) => ({ id: `s${slide}` }))
			: slides
	);
	let context = $state<CarouselContext>();
	$effect(() => {
		log.context = context;
	});

	// The size on the scroll axis comes from the carousel, or from the slide.
	const sizeOf = (slide: Slide) => (slide.size ? `--carousel-slide-size:${slide.size}px;` : '');
	const heightOf = (slide: Slide) =>
		slide.height ? `height:${slide.height}px` : root.autoHeight ? '' : 'height:100%';

	function onChange(next: number, details: CarouselChangeDetails) {
		log.changes.push([next, details.reason]);
		if (root.controlledIndex && !refuse) index = next;
	}
</script>

{#snippet content(slide: Slide)}
	<div style={heightOf(slide)}>
		{slide.id}
		{#if controls}
			<a
				href="#{slide.id}"
				data-testid="link-{slide.id}"
				onclick={(event) => {
					event.preventDefault();
					log.clicks += 1;
				}}
			>
				Open {slide.id}
			</a>
			<input aria-label="Note {slide.id}" data-testid="input-{slide.id}" />
		{/if}
	</div>
{/snippet}

{#snippet triggers()}
	{#if indicators !== 'none'}
		<Carousel.SlideTriggers tabs={indicators === 'tabs'} data-testid="indicators" />
	{/if}
{/snippet}

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- the CSS of a test. -->
	{#if css}{@html `<style>${css}</style>`}{/if}
</svelte:head>

{#if shown}
	<!-- The margin keeps the carousel away from the mouse of the test. -->
	<div
		{dir}
		style="margin:24px;width:{width}px;font:12px/16px sans-serif;{hidden ? 'display:none' : ''}"
	>
		<Carousel.Root
			aria-label="Photos"
			data-testid="root"
			{...root}
			bind:index
			bind:context
			{onChange}
			onChangeEnd={(next) => log.ends.push(next)}
		>
			{#if autoplay}
				<Carousel.Autoplay data-testid="autoplay" {...autoplay} />
			{/if}
			{#if indicatorsFirst}{@render triggers()}{/if}
			<Carousel.Viewport
				data-testid="viewport"
				style="{root.autoHeight ? '' : `height:${height}px;`}{viewportStyle}"
			>
				{#if virtual}
					<Carousel.VirtualItems items={list} {overscan} {estimateSize}>
						{#snippet children(slide, position)}
							<Carousel.Item index={position} style={sizeOf(slide)} data-slide={slide.id}>
								{@render content(slide)}
							</Carousel.Item>
						{/snippet}
					</Carousel.VirtualItems>
				{:else}
					{#each list as slide (slide.id)}
						<Carousel.Item style={sizeOf(slide)} data-slide={slide.id}>
							{@render content(slide)}
						</Carousel.Item>
					{/each}
				{/if}
			</Carousel.Viewport>
			<Carousel.Previous data-testid="previous">Previous</Carousel.Previous>
			<Carousel.Next data-testid="next">Next</Carousel.Next>
			{#if !indicatorsFirst}{@render triggers()}{/if}
			<Carousel.Status data-testid="status" />
		</Carousel.Root>
	</div>
{/if}
<button type="button" data-testid="outside">Outside</button>
