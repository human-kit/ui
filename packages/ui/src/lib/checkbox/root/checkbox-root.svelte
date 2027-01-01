<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { withField } from '../../primitives/field-context.js';
	import { forwardHiddenInputFocus, stopHiddenInputClick } from '../../primitives/hidden-input.js';
	import { handleCheckableEvent, syncedContent } from '../../primitives/checkable.svelte.js';
	import { getCheckboxGroupContext } from '../../checkbox-group/root/context.svelte.js';
	import { setCheckboxContext } from './context.js';
	import { CheckboxRootState, type CheckboxProps } from './checkbox-state.svelte.js';

	type CheckboxRootProps = Omit<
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
		id?: string;
		element?: HTMLSpanElement | null;
		name?: string;
		/** @default 'on' */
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
		 * Give your own code full control of `checked`. The component stops to write back to the prop,
		 * and it reports only through `onCheckedChange`. Thus the parent can refuse a change: the parent
		 * does not send the new value down. The default is off, because `bind:checked` is the usual case
		 * and it needs the write-back.
		 * @default false
		 */
		controlledChecked?: boolean;
		/**
		 * The indeterminate state. By default it goes in the two directions: use `bind:indeterminate`.
		 */
		indeterminate?: boolean;
		/**
		 * The indeterminate state at the start, for when you give no `indeterminate`.
		 * @default false
		 */
		defaultIndeterminate?: boolean;
		/**
		 * Give your own code full control of `indeterminate`. Read `controlledChecked`.
		 * @default false
		 */
		controlledIndeterminate?: boolean;
		/** The component calls it when the user changes the checked state. */
		onCheckedChange?: (checked: boolean) => void;
		/** The component calls it when the user changes the indeterminate state. From the indeterminate state, the first user action makes the checkbox checked. */
		onIndeterminateChange?: (indeterminate: boolean) => void;
		/** @default false */
		disabled?: boolean;
		/** @default false */
		readonly?: boolean;
		/** @default false */
		required?: boolean;
		children?: Snippet;
		class?: string;
		/** The accessible name, for when the user sees no name. */
		'aria-label'?: string;
		/** The id of the element that gives the checkbox its name. */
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

	// The bindable props are named only to declare them bindable. The checkbox never assigns
	// them, so Svelte makes no prop signal for them; the checkbox writes the bindings itself (see
	// `writeBindable`).
	let {
		checked = $bindable(),
		indeterminate = $bindable(),
		element = $bindable(),
		...props
	}: CheckboxRootProps = $props();

	// Inside a `CheckboxGroup.Root` the group owns the checked state. The props object itself,
	// not the rest proxy, as in `Toggle.Root`: the checkbox reads every prop from it, as it is,
	// for its life.
	const checkboxGroup = getCheckboxGroupContext();
	// svelte-ignore state_referenced_locally
	// The server gets a copy of the props without the bindable ones: it puts them back, to render
	// their values.
	const state = new CheckboxRootState(
		withField(
			(browser ? props.valueOf() : { ...props, checked, indeterminate, element }) as CheckboxProps
		),
		generatedId,
		checkboxGroup
	);
	if (checkboxGroup) onDestroy(() => state.unregister());
	setCheckboxContext(state);

	// The client renders the checkbox without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy; `sync` sets the tab stop and `aria-checked` of the client
	// element. Both snippets take the state as their argument, so Svelte makes them once for
	// every checkbox, not once per checkbox.
	const render = browser ? clientCheckbox : serverCheckbox;
</script>

{#snippet clientCheckbox(state: CheckboxRootState)}
	<input
		tabindex="-1"
		type="checkbox"
		aria-hidden="true"
		data-checkbox-input="true"
		onclick={stopHiddenInputClick}
		onchange={handleCheckableEvent}
		onfocusin={forwardHiddenInputFocus}
		style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
	/><!-- svelte-ignore a11y_role_has_required_aria_props, a11y_interactive_supports_focus --><span
		role="checkbox"
		data-checkbox-root="true"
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

{#snippet serverCheckbox(state: CheckboxRootState)}
	<input {...state.serverInput({ 'data-checkbox-input': 'true' })} /><span
		{...state.serverRoot({ role: 'checkbox', 'data-checkbox-root': 'true' })}
	>
		{@render (state.props.children as Snippet | undefined)?.()}
	</span>
{/snippet}

{@render render(state)}
