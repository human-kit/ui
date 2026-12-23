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
		'progress',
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
	import { renderTwice } from '../../primitives/render-twice.js';
	import type { CarouselRootProps } from '../types.js';
	import { CarouselState } from './carousel-state.svelte.js';
	import { getCarouselContext, setCarouselContext } from './context.js';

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

	const nested = getCarouselContext() !== undefined;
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
		// On the server, `own` has no prop that the line above names.
		untrack(() => (browser ? own.index : index) ?? own.defaultIndex ?? 0)
	);
	setCarouselContext(carousel);
	writeBindable(own, 'context', carousel);
	// A `bind:index` that starts undefined gets the first index, without a first change.
	if (untrack(() => own.index === undefined && !own.controlledIndex)) {
		writeBindable(own, 'index', carousel.index);
	}

	let focusWithin = $state(false);
	let focusVisible = $state(false);

	const initialStyle = carousel.initialRootStyle;

	class RootPart extends ElementPart {
		override get attributes(): Record<string, unknown> {
			const { gap, slidesPerView, style } = own;
			const { autoplayInterval } = carousel;
			// Only what a prop gives: a class of the root can set the variables too. A slide takes the
			// other two back for a carousel in it, but its own size can be a class, thus this one is here.
			const styles = [
				slidesPerView !== undefined && `--carousel-slides-per-view:${slidesPerView}`,
				gap !== undefined && `--carousel-gap:${typeof gap === 'number' ? `${gap}px` : gap}`,
				nested && '--carousel-slide-size:initial',
				carousel.options.props.progress && initialStyle,
				autoplayInterval !== undefined && `--carousel-autoplay-interval:${autoplayInterval}ms`,
				style
			];
			return {
				id: carousel.options.id,
				role: own.role ?? 'region',
				'aria-roledescription':
					own['aria-roledescription'] ?? localize(carousel.locale, CAROUSEL_ROLE),
				class: own.class,
				style: styles.filter(Boolean).join(';') || undefined,
				'data-orientation': carousel.vertical ? 'vertical' : 'horizontal',
				'data-loop': carousel.loops || undefined,
				...carousel.overflow,
				'data-dragging': carousel.dragging || undefined,
				'data-rotating': carousel.autoplaying || undefined,
				'data-waiting': carousel.autoplayWaiting || undefined,
				'data-disabled': carousel.disabled || undefined,
				'data-focus-within': focusWithin || undefined,
				'data-focus-visible': focusVisible || undefined
			};
		}

		/** What the server wrote: it guesses the edges, and an autoplay waits there. */
		override get templateAttributes(): Record<string, unknown> {
			const { attributes } = this.element!;
			return Object.fromEntries(Array.from(attributes, ({ name, value }) => [name, value]));
		}

		override get sync(): undefined {
			void super.sync;
			// A new attribute takes the progress away.
			carousel.rootStyles.restore();
			return undefined;
		}
	}
	const part = new RootPart(own, OWN_PROPS, { 'data-carousel-root': 'true' }, (node) => {
		carousel.rootStyles.connect(node);
		writeBindable(own, 'element', node);
	});

	// The derived stops a spread that changes and gives the same index: it would undo a move of the user.
	const given = $derived(own.index);
	$effect(() => {
		const next = given;
		if (next !== undefined) untrack(() => carousel.setIndex(next));
	});

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLElement }) {
		const target = event.type === 'focusin' ? event.target : event.relatedTarget;
		focusWithin = target instanceof Node && event.currentTarget.contains(target);
		focusVisible = focusWithin && shouldShowFocusVisible(target as HTMLElement);
	}

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientRoot : renderTwice(serverRoot, () => carousel.rendersAgain());
</script>

{#snippet serverRoot()}{@render serverDiv(part)}{/snippet}

{#snippet clientRoot()}
	<div
		data-carousel-root="true"
		data-sync={part.sync}
		onfocusin={handleFocus}
		onfocusout={handleFocus}
	>
		{@render hostContent(part)}
	</div>
{/snippet}

{@render render()}
