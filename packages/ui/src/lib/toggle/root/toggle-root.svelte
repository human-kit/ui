<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ToggleState, type ToggleRenderState as RenderState } from './toggle-state.svelte.js';

	export type ToggleRenderState = RenderState;

	/**
	 * The only child of the client `<button>`: its content, then the effect that applies its
	 * attributes. A plain `$effect.pre` costs less to make than an attribute of the template, and
	 * it does not set `disabled` on every toggle that mounts. Typed as a snippet, so that
	 * `{@render}` takes it.
	 */
	const clientContent = ((anchor: Node, getState: () => ToggleState) => {
		(hostContent as unknown as (anchor: Node, getState: () => ToggleState) => void)(
			anchor,
			getState
		);
		const toggle = getState();
		$effect.pre(() => {
			toggle.sync();
		});
	}) as unknown as Snippet<[ToggleState]>;
</script>

<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import {
		getGroupedToggleFactory,
		getToggleGroupContext,
		type ToggleGroupValue
	} from '../../toggle-group/root/context.svelte.js';
	import {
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

	// The bindable props are named only to declare them bindable. The toggle never assigns them,
	// so Svelte makes no prop signal for them; the toggle writes the bindings itself (see
	// `writeBindable`).
	let { selected = $bindable(), element = $bindable(), ...props }: ToggleRootProps = $props();

	const toggleGroup = getToggleGroupContext();
	// The props object itself, not the rest proxy, as in `Button.Root`: the toggle reads every
	// prop from it, as it is, for its life. The server gets a copy of the props without the
	// bindable ones: it puts them back, to render their values.
	// svelte-ignore state_referenced_locally
	const ownProps = (browser ? props.valueOf() : { ...props, selected, element }) as ToggleProps;
	const toggle = toggleGroup
		? getGroupedToggleFactory()!(toggleGroup, ownProps, generatedId)
		: new ToggleState(ownProps, generatedId);

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here rather than
	// through another module so that a bundler can drop the server copy. Both snippets take the
	// state as their argument, so Svelte makes them once for every toggle, not once per toggle.
	const render = browser ? clientToggle : serverToggle;
</script>

{#snippet clientToggle(toggle: ToggleState)}
	<button
		type="button"
		data-toggle-root="true"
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
		onfocusout={handleToggleEvent}
	>
		{@render clientContent(toggle)}
	</button>
{/snippet}

{#snippet serverToggle(toggle: ToggleState)}
	<button {...serverToggleAttributes(toggle)}>
		{@render (toggle.content as Snippet<[ToggleRenderState]> | undefined)?.(toggle)}
	</button>
{/snippet}

{@render render(toggle)}
