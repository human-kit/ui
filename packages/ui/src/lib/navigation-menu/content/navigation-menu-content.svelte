<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { isRtl } from '../../internal/rtl.js';
	import { floating, type ExtendedPlacement } from '../../primitives/floating.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { useNavigationMenuItem } from '../root/context.svelte.js';

	/**
	 * NavigationMenu.Content - The panel of an item. It goes in the NavigationMenu.Viewport when the
	 * menu has one, and under its trigger if not.
	 */
	type NavigationMenuContentProps = {
		/**
		 * Keeps the panel in the page while it is closed, thus the HTML of the server has its links.
		 * Set `false` to make the panel only when it opens.
		 * @default true
		 */
		forceMount?: boolean;
		/**
		 * The position against the trigger, without a viewport. The default is `bottom-start`, or the
		 * side of the trigger in a vertical menu.
		 */
		placement?: ExtendedPlacement;
		/**
		 * The distance from the trigger, on the main axis, without a viewport.
		 * @default 8
		 */
		offset?: number;
		/**
		 * Moves the panel to the opposite side when the space is not sufficient, without a viewport.
		 * @default true
		 */
		shouldFlip?: boolean;
		/** The element that gives the limits of the position, without a viewport. */
		boundaryElement?: Element | null;
		/**
		 * Positions the panel against the trigger or in the viewport. Set `false` to render the panel in
		 * place, for example as a section of a menu on a small screen.
		 * @default true
		 */
		positioning?: boolean;
		/** The links, and any other content. */
		children?: Snippet;
		/** The CSS class names of the panel. */
		class?: string;
		/** A bindable reference to the panel element. */
		element?: HTMLDivElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id' | 'hidden'>;

	let {
		forceMount = true,
		placement,
		offset = 8,
		shouldFlip = true,
		boundaryElement = null,
		positioning = true,
		children,
		class: className,
		style,
		element: elementProp = $bindable(),
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
		...restProps
	}: NavigationMenuContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const item = useNavigationMenuItem('NavigationMenu.Content');
	const menu = item.root;

	let side = $state<string>();
	const viewport = $derived(positioning ? menu.viewport : null);
	const floats = $derived(positioning && !viewport);

	const presence = createPresence(
		() => item.isOpen,
		() => element,
		// A panel that is open from the start does not come in: the server sends it as it stays.
		{ initiallyMounted: untrack(() => item.isOpen) }
	);
	// The presence starts one update after `isOpen`. The viewport measures the panel before that, and
	// without its start state this fixes the final styles: the transition would not run.
	const isStarting = $derived(presence.isStarting || (item.isOpen && !presence.isMounted));
	const isVisible = $derived(
		item.isOpen ||
			presence.isMounted ||
			// The last panel stays in the viewport until the viewport itself is gone.
			(menu.value === null && menu.shownItem === item && !!viewport?.isMounted)
	);
	const defaultPlacement = $derived(
		menu.orientation === 'horizontal'
			? 'bottom-start'
			: item.isOpen && isRtl(item.trigger)
				? 'left-start'
				: 'right-start'
	);

	$effect(() => {
		item.panel = element;
		return () => (item.panel = null);
	});

	// The panel moves into the viewport by hand, thus it keeps the contexts of the place that it
	// was written in, and the server renders it there. It moves the first time that it opens: most
	// of the panels of a page never do.
	let hasMoved = false;
	$effect(() => {
		const node = element;
		const host = viewport?.host;
		if (!node || !host || !(isVisible || hasMoved)) return;
		hasMoved = true;
		const home = document.createComment('');
		node.before(home);
		host.append(node);
		return () => {
			// The panel goes back only when the viewport goes away, not when the panel itself does.
			if (node.parentNode === host && home.isConnected) return home.replaceWith(node);
			home.remove();
			if (node.parentNode === host) node.remove();
		};
	});

	// An effect and not an action: a closed panel needs no position.
	$effect(() => {
		if (!element || !floats || !isVisible) return;
		const position = floating(element, {
			anchor: item.trigger,
			placement: placement ?? defaultPlacement,
			offset,
			shouldFlip,
			boundaryElement,
			onPositionUpdate: (_x, _y, finalPlacement) => (side = finalPlacement.split('-')[0])
		});
		return () => position?.destroy?.();
	});
</script>

<!-- The inline `display`: a class such as `grid` is stronger than `hidden`. A closed panel is not
     inert, because `display: none` is sufficient, and CSS can then show it with no JavaScript. -->
{#if forceMount || isVisible}
	<div
		{...restProps}
		bind:this={() => element, (node) => (elementProp = element = node)}
		id={item.panelId}
		class={className}
		hidden={!isVisible || undefined}
		inert={isVisible && !item.isOpen}
		data-navigation-menu-content="true"
		data-orientation={menu.orientation}
		data-state={item.isOpen ? 'open' : 'closed'}
		data-starting-style={isStarting || undefined}
		data-ending-style={presence.isExiting || undefined}
		data-entering={presence.isEntering || undefined}
		data-exiting={presence.isExiting || undefined}
		data-switching={((item.isOpen || presence.isExiting) && menu.activationDirection !== null) ||
			undefined}
		data-activation-direction={menu.activationDirection ?? undefined}
		data-placement={floats ? side : undefined}
		{style}
		style:display={isVisible ? undefined : 'none'}
		style:position={viewport ? 'absolute' : floats && isVisible ? 'fixed' : undefined}
		style:top={viewport ? '0' : undefined}
		style:left={viewport ? '0' : undefined}
		onpointerenter={(event) => {
			onPointerEnterExternal?.(event);
			menu.enterPanel(event);
		}}
		onpointerleave={(event) => {
			onPointerLeaveExternal?.(event);
			if (!viewport) menu.leavePanel(event);
		}}
	>
		{@render children?.()}
	</div>
{/if}
