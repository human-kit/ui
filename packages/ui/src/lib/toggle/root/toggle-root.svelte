<script lang="ts" module>
	import type { ToggleRenderState as RenderState } from './toggle-state.svelte.js';

	export type ToggleRenderState = RenderState;
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import {
		getGroupedToggleFactory,
		getToggleGroupContext,
		type ToggleGroupValue
	} from '../../toggle-group/root/context.svelte.js';
	import {
		ToggleState,
		handleToggleEvent,
		serverToggleAttributes,
		type ToggleProps
	} from './toggle-state.svelte.js';

	type ToggleRootProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-pressed' | 'type' | 'value'
	> & {
		/**
		 * The stable identifier, which the component puts on the button. In a `ToggleGroup.Root`, the
		 * selection needs it. It does not show the selected state.
		 */
		value?: ToggleGroupValue;
		/**
		 * The selected state at the start, for when the component controls the state. In a
		 * `ToggleGroup`, the component ignores it.
		 * @default false
		 */
		defaultSelected?: boolean;
		/**
		 * The selected state. You can bind it. When your own code controls the state, `undefined`
		 * becomes `false`. In a `ToggleGroup`, the component ignores it.
		 */
		selected?: boolean;
		/** The component calls it when the user changes the selected state. */
		onChange?: (selected: boolean) => void;
		/**
		 * Stops the interaction with the toggle and removes it from the focus order.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * The content of the button. As a snippet, it can receive the current render state, for
		 * example `selected`.
		 */
		children?: Snippet<[ToggleRenderState]> | Snippet;
		class?: string;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
	};

	const generatedId = $props.id();

	// Only the bindable props are named: the toggle reads every other prop from `props`.
	let {
		selected = $bindable(),
		element = $bindable<HTMLButtonElement | null>(null),
		...props
	}: ToggleRootProps = $props();

	const toggleGroup = getToggleGroupContext();
	const selectedProp = (next?: boolean) => (next === undefined ? selected : (selected = next));
	const bindElement = (node: HTMLButtonElement | null) => (element = node);
	// `props` is the rest object of the props, the same object for the life of the toggle.
	// svelte-ignore state_referenced_locally
	const toggle = toggleGroup
		? getGroupedToggleFactory()!(
				toggleGroup,
				props as ToggleProps,
				generatedId,
				selectedProp,
				bindElement
			)
		: new ToggleState(props as ToggleProps, generatedId, selectedProp, bindElement);

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `BROWSER` is a constant of the build, read here rather than
	// through another module so that a bundler can drop the server copy. Both snippets take the
	// state as their argument, so Svelte makes them once for every toggle, not once per toggle.
	const render = BROWSER ? clientToggle : serverToggle;
</script>

{#snippet clientToggle(toggle: ToggleState)}
	<button
		type="button"
		data-toggle-root="true"
		disabled={toggle.sync}
		onclick={handleToggleEvent}
		onkeydown={handleToggleEvent}
		onkeyup={handleToggleEvent}
		onpointerdown={handleToggleEvent}
		onpointerup={handleToggleEvent}
		onpointerover={handleToggleEvent}
		onpointerout={handleToggleEvent}
		onmousedown={handleToggleEvent}
		onmouseup={handleToggleEvent}
		onfocusin={handleToggleEvent}
		onfocusout={handleToggleEvent}>{@render hostContent(toggle)}</button
	>
{/snippet}

{#snippet serverToggle(toggle: ToggleState)}
	<button {...serverToggleAttributes(toggle)}
		>{@render (toggle.content as Snippet<[ToggleRenderState]> | undefined)?.(toggle)}</button
	>
{/snippet}

{@render render(toggle)}
