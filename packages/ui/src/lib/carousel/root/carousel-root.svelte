<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';
	// In the module script: the dependency scan of Vite finds no `serverDiv` for a script that uses it.
	import { serverDiv } from '../../primitives/server-element.svelte';

	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'index',
		'defaultIndex',
		'controlledIndex',
		'onChange',
		'onChangeEnd',
		'count',
		'orientation',
		'slidesPerView',
		'gap',
		'align',
		'snap',
		'moveBy',
		'loop',
		'stacked',
		'slideProgress',
		'autoHeight',
		'mouseDrag',
		'disabled',
		'children',
		'class',
		'style',
		'id',
		'element',
		'context',
		'data-carousel-root'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { fromStore } from 'svelte/store';
	import { browser } from '../../internal/environment.js';
	import { CAROUSEL_ROLE, localize } from '../../internal/localized-strings.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import type { CarouselRootProps } from '../types.js';
	import { CarouselState } from './carousel-state.svelte.js';
	import { setCarouselContext } from './context.js';

	/**
	 * Carousel.Root — a set of slides, with one or more of them in view.
	 *
	 * It holds the index and the options, and the other parts read them. Give it a name with
	 * `aria-label` or `aria-labelledby`.
	 */
	const generatedId = $props.id();

	// These are named only to declare them bindable: `writeBindable` writes the bindings.
	let {
		index = $bindable(),
		element = $bindable(),
		context = $bindable(),
		...props
	}: CarouselRootProps = $props();

	// The props object itself, not a copy: the carousel reads each option from it (see `Button.Root`).
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as CarouselRootProps & Record<string | symbol, unknown>;

	const localeStore = getLocaleContext()?.locale;
	const locale = localeStore ? fromStore(localeStore) : undefined;

	const carousel = new CarouselState(
		{
			id: untrack(() => own.id) ?? generatedId,
			get locale() {
				return locale?.current;
			},
			props: own,
			publish(next, details) {
				if (!own.controlledIndex) writeBindable(own, 'index', next);
				own.onChange?.(next, details);
			}
		},
		untrack(() => own.index ?? own.defaultIndex ?? 0)
	);
	setCarouselContext(carousel);
	writeBindable(own, 'context', carousel);
	// A `bind:index` that starts undefined gets the first index, without a first change.
	if (untrack(() => own.index === undefined && !own.controlledIndex)) {
		writeBindable(own, 'index', carousel.index);
	}

	let focusWithin = $state(false);
	let focusVisible = $state(false);

	class RootPart extends ElementPart {
		override get attributes(): Record<string, unknown> {
			const { gap, slidesPerView, style } = own;
			// `initial` stops the values of a carousel around this one.
			const styles =
				`--carousel-slides-per-view:${slidesPerView ?? 'initial'};` +
				`--carousel-gap:${typeof gap === 'number' ? `${gap}px` : (gap ?? 'initial')};` +
				`--carousel-slide-size:initial${style ? `;${style}` : ''}`;
			return {
				id: carousel.options.id,
				role: own.role ?? 'region',
				'aria-roledescription':
					own['aria-roledescription'] ?? localize(carousel.locale, CAROUSEL_ROLE),
				class: own.class,
				style: styles,
				'data-orientation': carousel.vertical ? 'vertical' : 'horizontal',
				'data-loop': carousel.loops || undefined,
				'data-dragging': carousel.dragging || undefined,
				'data-disabled': carousel.disabled || undefined,
				'data-focus-within': focusWithin || undefined,
				'data-focus-visible': focusVisible || undefined
			};
		}
	}
	const part = new RootPart(own, OWN_PROPS, { 'data-carousel-root': 'true' }, (node) =>
		writeBindable(own, 'element', node)
	);

	$effect(() => {
		const next = own.index;
		if (next !== undefined) untrack(() => carousel.setIndex(next));
	});

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLElement }) {
		const target = event.type === 'focusin' ? event.target : event.relatedTarget;
		focusWithin = target instanceof Node && event.currentTarget.contains(target);
		focusVisible = focusWithin && shouldShowFocusVisible(target as HTMLElement);
	}

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientRoot : serverDiv;
</script>

{#snippet clientRoot(part: ElementPart)}
	<div
		data-carousel-root="true"
		data-sync={part.sync}
		onfocusin={handleFocus}
		onfocusout={handleFocus}
	>
		{@render hostContent(part)}
	</div>
{/snippet}

{@render render(part)}
