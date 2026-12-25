<script lang="ts">
	import { untrack } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { followRtl } from '../../internal/rtl.js';
	import { floating, type ExtendedPlacement } from '../../primitives/floating.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { useNavigationMenuContext } from '../root/context.svelte.js';
	import { boxRelativeTo } from '../root/geometry.js';

	/**
	 * NavigationMenu.Viewport - One box that shows the open panel, whichever it is. It has the size
	 * of that panel, and it moves with the trigger.
	 */
	type NavigationMenuViewportProps = {
		/**
		 * What the box goes against: the trigger of the open panel, or the list, where it stays in one
		 * place.
		 * @default 'trigger'
		 */
		anchor?: 'trigger' | 'list';
		/**
		 * The position against the anchor. The default is `bottom`, or the side of the list in a
		 * vertical menu.
		 */
		placement?: ExtendedPlacement;
		/**
		 * The distance from the anchor, on the main axis.
		 * @default 8
		 */
		offset?: number;
		/**
		 * Moves the box to the opposite side when the space is not sufficient.
		 * @default true
		 */
		shouldFlip?: boolean;
		/** The element that gives the limits of the position. */
		boundaryElement?: Element | null;
		/** The CSS class names of the box. */
		class?: string;
		/** A bindable reference to the box element. */
		element?: HTMLDivElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

	let {
		anchor = 'trigger',
		placement,
		offset = 8,
		shouldFlip = true,
		boundaryElement = null,
		class: className,
		style,
		element: elementProp = $bindable(),
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
		...restProps
	}: NavigationMenuViewportProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	// The custom properties that `floating` writes, for the box that the user sees.
	const VARIABLES = [
		'--available-width',
		'--available-height',
		'--trigger-width',
		'--transform-origin'
	];

	const menu = useNavigationMenuContext('NavigationMenu.Viewport');

	let host: HTMLDivElement | null = $state(null);
	let ruler: HTMLDivElement | null = $state(null);
	let size = $state.raw<{ width: number; height: number } | null>(null);
	/** What the padding and the border of the box add to the size of the panel. */
	let extra = $state.raw({ left: 0, top: 0, width: 0, height: 0 });
	let position = $state.raw<{ left: number; top: number } | null>(null);
	let side = $state<string>();

	const item = $derived(menu.shownItem);
	const presence = createPresence(
		() => menu.value !== null,
		() => element,
		{ initiallyMounted: untrack(() => menu.value !== null) }
	);
	const isVisible = $derived(menu.value !== null || presence.isMounted);
	// In view with its start state from the first update (see `NavigationMenu.Content`).
	const isStarting = $derived(presence.isStarting || (menu.value !== null && !presence.isMounted));
	const target = $derived(
		anchor === 'list'
			? (item?.trigger?.closest<HTMLElement>('[data-navigation-menu-list]') ?? null)
			: (item?.trigger ?? null)
	);
	const defaultPlacement = $derived(
		menu.orientation === 'horizontal'
			? 'bottom'
			: target && followRtl(target)
				? 'left-start'
				: 'right-start'
	);

	$effect(() => {
		if (!host || !element) return;
		menu.viewport = {
			host,
			frame: element,
			get isMounted() {
				return presence.isMounted;
			}
		};
		return () => (menu.viewport = null);
	});

	// The box takes the size of the open panel. It starts with no size each time it opens: from
	// `auto`, a transition of the consumer does not run, thus the box grows only between panels.
	$effect(() => {
		const panel = item?.panel;
		if (!isVisible) {
			size = position = null;
			return;
		}
		if (!panel) return;
		const measure = () => {
			if (!panel.offsetWidth || !element) return;
			const css = getComputedStyle(element);
			const left = parseFloat(css.paddingLeft);
			const top = parseFloat(css.paddingTop);
			const { offsetWidth, offsetHeight, clientWidth, clientHeight } = element;
			extra = {
				left,
				top,
				width: left + parseFloat(css.paddingRight) + offsetWidth - clientWidth,
				height: top + parseFloat(css.paddingBottom) + offsetHeight - clientHeight
			};
			size = { width: panel.offsetWidth, height: panel.offsetHeight };
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(panel);
		return () => observer.disconnect();
	});

	// `floating` measures the element that it moves. The box that the user sees can be in the middle
	// of a transition, thus a hidden ruler with the final size takes its place. It is `absolute` as
	// the box is: an element around the menu that clips the box must also limit the ruler.
	function place(finalPlacement: string) {
		if (!element || !ruler || !size) return;
		side = finalPlacement.split('-')[0];
		const { left, top } = boxRelativeTo(ruler, element);
		if (left !== position?.left || top !== position?.top) position = { left, top };
		for (const name of VARIABLES) {
			element.style.setProperty(name, ruler.style.getPropertyValue(name));
		}
	}

	const floatingOptions = $derived.by((): Parameters<typeof floating>[1] => {
		// A new size gives new options, thus a new position in the same frame. From the observer of
		// `floating`, it comes one frame later, and the box jumps.
		void size;
		return {
			anchor: target,
			placement: placement ?? defaultPlacement,
			offset,
			shouldFlip,
			boundaryElement,
			onPositionUpdate: (_x, _y, finalPlacement) => place(finalPlacement)
		};
	});

	const px = (value: number | undefined) => (value === undefined ? undefined : `${value}px`);
</script>

{#if size}
	<div
		bind:this={ruler}
		aria-hidden="true"
		style="position:absolute;visibility:hidden;pointer-events:none;"
		style:width={px(size.width + extra.width)}
		style:height={px(size.height + extra.height)}
		use:floating={floatingOptions}
	></div>
{/if}
<div
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	class={className}
	hidden={!isVisible || undefined}
	data-navigation-menu-viewport="true"
	data-orientation={menu.orientation}
	data-state={menu.value === null ? 'closed' : 'open'}
	data-starting-style={isStarting || undefined}
	data-ending-style={presence.isExiting || undefined}
	data-entering={presence.isEntering || undefined}
	data-exiting={presence.isExiting || undefined}
	data-placement={side}
	{style}
	style:position="absolute"
	style:box-sizing="content-box"
	style:overflow="hidden"
	style:display={isVisible ? undefined : 'none'}
	style:left={px(position?.left)}
	style:top={px(position?.top)}
	style:width={px(size?.width)}
	style:height={px(size?.height)}
	onpointerenter={(event) => {
		onPointerEnterExternal?.(event);
		menu.enterPanel(event);
	}}
	onpointerleave={(event) => {
		onPointerLeaveExternal?.(event);
		menu.leavePanel(event);
	}}
>
	<!-- As wide as the page: a panel takes its own width, not the one of the box in motion. -->
	<div
		bind:this={host}
		style="position:absolute;width:calc(100vw - 16px);"
		style:left={px(extra.left)}
		style:top={px(extra.top)}
	></div>
</div>
