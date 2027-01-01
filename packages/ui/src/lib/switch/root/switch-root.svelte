<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { withField } from '../../primitives/field-context.js';
	import { forwardHiddenInputFocus, stopHiddenInputClick } from '../../primitives/hidden-input.js';
	import { setSwitchContext } from './context.js';
	import { handleCheckableEvent, syncedContent } from '../../primitives/checkable.svelte.js';
	import { SwitchState, type SwitchProps } from './switch-state.svelte.js';

	type SwitchRootProps = Omit<
		HTMLAttributes<HTMLSpanElement>,
		| 'children'
		| 'class'
		| 'id'
		| 'role'
		| 'aria-checked'
		| 'aria-disabled'
		| 'aria-readonly'
		| 'aria-required'
		| 'onclick'
		| 'onkeydown'
		| 'value'
	> & {
		/**
		 * The id of the hidden input, thus a `label[for]` element can point at the switch. If you give
		 * none, the component makes one.
		 */
		id?: string;
		/** A bindable reference to the root element. */
		element?: HTMLSpanElement | null;
		/** The name that the form submits while the switch is on. */
		name?: string;
		/**
		 * The value that the form submits while the switch is on. It does not change the visual state.
		 * @default 'on'
		 */
		value?: string;
		/** The id of the form of the hidden input. */
		form?: string;
		/** The checked state. By default it goes in the two directions: use `bind:checked`. */
		checked?: boolean;
		/**
		 * The checked state at the start, for when you give no `checked`.
		 * @default false
		 */
		defaultChecked?: boolean;
		/**
		 * Give your own code full control of the state. The component stops to write back to `checked`,
		 * and it reports only through `onCheckedChange`. Thus the parent can refuse a change: the parent
		 * does not send the new value down. The default is off, because `bind:checked` is the usual case
		 * and it needs the write-back.
		 * @default false
		 */
		controlledChecked?: boolean;
		/** The component calls it when the user changes the switch. */
		onCheckedChange?: (checked: boolean) => void;
		/**
		 * Stops the interaction with the switch and removes it from the focus order.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * Keeps the switch focusable, but stops the changes of the state.
		 * @default false
		 */
		readonly?: boolean;
		/**
		 * Makes the hidden input required for the form validation.
		 * @default false
		 */
		required?: boolean;
		children?: Snippet;
		class?: string;
		/** The accessible name, for when the user sees no name. */
		'aria-label'?: string;
		/** The id of the element that gives the switch its name. */
		'aria-labelledby'?: string;
		/** Replaces the default position in the tab order. */
		tabindex?: number;
		onclick?: HTMLAttributes<HTMLSpanElement>['onclick'];
		onkeydown?: HTMLAttributes<HTMLSpanElement>['onkeydown'];
		onkeyup?: HTMLAttributes<HTMLSpanElement>['onkeyup'];
		onfocus?: HTMLAttributes<HTMLSpanElement>['onfocus'];
		onblur?: HTMLAttributes<HTMLSpanElement>['onblur'];
		onpointerdown?: HTMLAttributes<HTMLSpanElement>['onpointerdown'];
		onpointerup?: HTMLAttributes<HTMLSpanElement>['onpointerup'];
		onpointercancel?: HTMLAttributes<HTMLSpanElement>['onpointercancel'];
		onpointerenter?: HTMLAttributes<HTMLSpanElement>['onpointerenter'];
		onpointerleave?: HTMLAttributes<HTMLSpanElement>['onpointerleave'];
		onmousedown?: HTMLAttributes<HTMLSpanElement>['onmousedown'];
		onmouseup?: HTMLAttributes<HTMLSpanElement>['onmouseup'];
		onmouseenter?: HTMLAttributes<HTMLSpanElement>['onmouseenter'];
		onmouseleave?: HTMLAttributes<HTMLSpanElement>['onmouseleave'];
	};

	const generatedId = $props.id();

	// The bindable props are named only to declare them bindable. The switch never assigns them,
	// so Svelte makes no prop signal for them; the switch writes the bindings itself (see
	// `writeBindable`).
	let { checked = $bindable(), element = $bindable(), ...props }: SwitchRootProps = $props();

	// The props object itself, not the rest proxy, as in `Toggle.Root`: the switch reads every
	// prop from it, as it is, for its life.
	// svelte-ignore state_referenced_locally
	// The server gets a copy of the props without the bindable ones: it puts them back, to render
	// their values.
	const state = new SwitchState(
		withField((browser ? props.valueOf() : { ...props, checked, element }) as SwitchProps),
		generatedId
	);
	setSwitchContext(state);

	// The client renders the switch without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy; `sync` sets the tab stop and `aria-checked` of the client
	// element. Both snippets take the state as their argument, so Svelte
	// makes them once for every switch, not once per switch.
	const render = browser ? clientSwitch : serverSwitch;
</script>

{#snippet clientSwitch(state: SwitchState)}
	<input
		tabindex="-1"
		type="checkbox"
		aria-hidden="true"
		data-switch-input="true"
		onclick={stopHiddenInputClick}
		onchange={handleCheckableEvent}
		onfocusin={forwardHiddenInputFocus}
		style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
	/><!-- svelte-ignore a11y_role_has_required_aria_props, a11y_interactive_supports_focus --><span
		role="switch"
		data-switch-root="true"
		onclick={handleCheckableEvent}
		onkeydown={handleCheckableEvent}
		onkeyup={handleCheckableEvent}
		onpointerdown={handleCheckableEvent}
		onpointerup={handleCheckableEvent}
		onpointerover={handleCheckableEvent}
		onpointerout={handleCheckableEvent}
		onfocusin={handleCheckableEvent}
		onfocusout={handleCheckableEvent}
	>
		{@render syncedContent(state)}
	</span>
{/snippet}

{#snippet serverSwitch(state: SwitchState)}
	<input {...state.serverInput({ 'data-switch-input': 'true' })} /><span
		{...state.serverRoot({ role: 'switch', 'data-switch-root': 'true' })}
	>
		{@render (state.props.children as Snippet | undefined)?.()}
	</span>
{/snippet}

{@render render(state)}
