<script lang="ts" module>
	// The attributes that the list renders or handles itself: a prop of the same name does not
	// replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'aria-orientation',
		'data-tabs-list',
		'data-orientation',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { TabsListProps, TabsValue } from '../types.js';
	import { useTabsContext } from '../root/context.svelte.js';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { isRtl } from '../../internal/rtl.js';

	type TabsListKeyboardEvent = KeyboardEvent & {
		currentTarget: EventTarget & HTMLDivElement;
	};
	type TabsListMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLDivElement;
	};

	let {
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		element = $bindable<HTMLDivElement | null>(null),
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		...restProps
	}: TabsListProps = $props();

	const tabs = useTabsContext();

	// The element comes through `host`: no binding or effect.
	let listNode: HTMLDivElement | null = null;
	function connect(node: HTMLDivElement | null) {
		const previous = listNode;
		listNode = element = node;
		if (node) tabs.setListElement(node);
		else if (previous && tabs.listElement === previous) tabs.setListElement(null);
	}

	function moveFocus(value: TabsValue | null) {
		if (value === null) return;
		tabs.setFocusVisible(true);
		tabs.focusValue(value, { activate: tabs.keyboardActivation === 'automatic' });
	}

	function getCurrentValue() {
		return tabs.focusedValue ?? tabs.selectedValue ?? tabs.getFirstEnabledValue();
	}

	function handleKeyDown(event: TabsListKeyboardEvent) {
		onKeyDownExternal?.(event);
		if (event.defaultPrevented) return;

		trackInteractionModality(event, event.target as HTMLElement | null);

		if (tabs.isDisabled) return;

		const currentValue = getCurrentValue();
		// In horizontal orientation the arrows are physical: under RTL the
		// visual "next" tab is the previous one in DOM order (APG).
		const orientation = tabs.orientation;
		const rtl = orientation === 'horizontal' && isRtl(event.currentTarget);
		const nextKeys =
			orientation === 'horizontal' ? [rtl ? 'ArrowLeft' : 'ArrowRight'] : ['ArrowDown'];
		const previousKeys =
			orientation === 'horizontal' ? [rtl ? 'ArrowRight' : 'ArrowLeft'] : ['ArrowUp'];

		if (nextKeys.includes(event.key)) {
			event.preventDefault();
			moveFocus(tabs.getNextEnabledValue(currentValue, 1));
			return;
		}

		if (previousKeys.includes(event.key)) {
			event.preventDefault();
			moveFocus(tabs.getNextEnabledValue(currentValue, -1));
			return;
		}

		if (event.key === 'Home') {
			event.preventDefault();
			moveFocus(tabs.getFirstEnabledValue());
			return;
		}

		if (event.key === 'End') {
			event.preventDefault();
			moveFocus(tabs.getLastEnabledValue());
			return;
		}

		if (event.key === 'Enter' || event.key === ' ') {
			const target = event.target;
			if (target instanceof HTMLElement && target.getAttribute('role') === 'tab') {
				event.preventDefault();
				const rawValue = target.dataset.tabsValue;
				const valueType = target.dataset.tabsValueType;
				const value =
					valueType === 'number' && rawValue !== undefined && !Number.isNaN(Number(rawValue))
						? Number(rawValue)
						: rawValue;
				if (value !== undefined) {
					tabs.activateTab(value);
				}
			}
		}
	}

	function handleMouseDown(event: TabsListMouseEvent) {
		trackInteractionModality(event, event.target as HTMLElement | null);
		tabs.setFocusVisible(false);
		onMouseDownExternal?.(event);
	}

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => connect(node as HTMLDivElement | null),
		() => children
	);
	const render = browser ? listClient : listServer;
</script>

{#snippet listClient()}
	<!-- `data-sync` reads a getter: a call there would be a derived per element. The tabs inside
	     take the focus, not the list. -->
	<!-- svelte-ignore a11y_interactive_supports_focus -->
	<div
		data-sync={host.sync}
		role="tablist"
		aria-orientation={tabs.orientation}
		data-tabs-list="true"
		data-orientation={tabs.orientation}
		data-disabled={tabs.isDisabled || undefined}
		onkeydown={handleKeyDown}
		onmousedown={handleMouseDown}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet listServer()}
	<div
		{...restProps}
		role="tablist"
		aria-orientation={tabs.orientation}
		data-tabs-list="true"
		data-orientation={tabs.orientation}
		data-disabled={tabs.isDisabled || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
