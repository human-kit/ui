<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { followPress, pressable } from '../../primitives/press.js';
	import { getComposerToolbarContext } from '../toolbar/context.svelte.js';

	type Props = Omit<HTMLButtonAttributes, 'type' | 'class' | 'children'> & {
		/** `aria-pressed`, or `undefined` for a plain button. */
		pressed?: boolean;
		active: boolean;
		enabled: boolean;
		onPress: () => void;
		class?: string;
		element?: HTMLButtonElement | null;
		children?: Snippet;
	};

	let {
		pressed,
		active,
		enabled,
		onPress,
		class: className,
		element = $bindable(),
		children,
		onclick,
		onmousedown,
		onfocus,
		onblur,
		...rest
	}: Props = $props();

	const id = $props.id();
	const toolbar = getComposerToolbarContext();
	if (toolbar) {
		const unregister = toolbar.register(id);
		$effect(() => unregister);
	}

	let focusVisible = $state.raw(false);
	let stopFocusVisible: (() => void) | null = null;
</script>

<!-- A disabled control keeps the focus in the toolbar (`aria-disabled`, not `disabled`), so the
     arrow keys still reach it and a screen reader can tell why it does nothing. -->
<button
	{...rest}
	bind:this={() => element, (node) => (element = pressable(node, followPress))}
	type="button"
	class={className}
	tabindex={toolbar ? (toolbar.tabStop === id ? 0 : -1) : undefined}
	aria-pressed={pressed}
	aria-disabled={!enabled || undefined}
	data-composer-toolbar-item=""
	data-item-id={id}
	data-active={active || undefined}
	data-disabled={!enabled || undefined}
	data-focus-visible={focusVisible || undefined}
	onmousedown={(event) => {
		onmousedown?.(event);
		// The press must not take the focus from the editor: the command works on its selection.
		event.preventDefault();
	}}
	onclick={(event) => {
		onclick?.(event);
		if (event.defaultPrevented || !enabled) return;
		onPress();
	}}
	onfocus={(event) => {
		onfocus?.(event);
		if (toolbar) toolbar.tabStop = id;
		const target = event.currentTarget;
		focusVisible = shouldShowFocusVisible(target);
		stopFocusVisible = followFocusVisible(target, (next) => (focusVisible = next));
	}}
	onblur={(event) => {
		onblur?.(event);
		stopFocusVisible?.();
		stopFocusVisible = null;
		focusVisible = false;
	}}
>
	{@render children?.()}
</button>
