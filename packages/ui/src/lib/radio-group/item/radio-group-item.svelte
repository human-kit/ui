<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { browser } from '../../internal/environment.js';
	import { forwardHiddenInputFocus, stopHiddenInputClick } from '../../primitives/hidden-input.js';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { useRadioGroupContext } from '../root/context.svelte.js';
	import { setRadioGroupItemContext } from './context.js';
	import {
		handleRadioEvent,
		RadioItemState,
		type RadioItemProps
	} from './radio-item-state.svelte.js';

	type RadioGroupItemProps = Omit<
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
		/** The id of the hidden input. A `<label for>` points to it. */
		id?: string;
		/** The radio element. Use `bind:element` to read it. */
		element?: HTMLSpanElement | null;
		/** The value this radio writes to the group. It must be unique inside the group. */
		value: string;
		/**
		 * Disables this radio alone. The group can disable every radio at once.
		 * @default false
		 */
		disabled?: boolean;
		/** The indicator and the content of the radio. */
		children?: Snippet;
		class?: string;
		/** The accessible name, for a radio with no text of its own. */
		'aria-label'?: string;
		/** The id of the element that names this radio. */
		'aria-labelledby'?: string;
		onkeydown?: HTMLAttributes<HTMLSpanElement>['onkeydown'];
		onkeyup?: HTMLAttributes<HTMLSpanElement>['onkeyup'];
		onfocus?: HTMLAttributes<HTMLSpanElement>['onfocus'];
		onblur?: HTMLAttributes<HTMLSpanElement>['onblur'];
		onclick?: HTMLAttributes<HTMLSpanElement>['onclick'];
		onpointerdown?: HTMLAttributes<HTMLSpanElement>['onpointerdown'];
		onpointerup?: HTMLAttributes<HTMLSpanElement>['onpointerup'];
		onpointercancel?: HTMLAttributes<HTMLSpanElement>['onpointercancel'];
		onpointerenter?: HTMLAttributes<HTMLSpanElement>['onpointerenter'];
		onpointerleave?: HTMLAttributes<HTMLSpanElement>['onpointerleave'];
		onmousedown?: HTMLAttributes<HTMLSpanElement>['onmousedown'];
		onmouseup?: HTMLAttributes<HTMLSpanElement>['onmouseup'];
		onmouseleave?: HTMLAttributes<HTMLSpanElement>['onmouseleave'];
	};

	const generatedId = $props.id();

	// The bindable prop is named only to declare it bindable. The radio never assigns it, so
	// Svelte makes no prop signal for it; the radio writes the binding itself (see
	// `writeBindable`).
	let { element = $bindable(), ...props }: RadioGroupItemProps = $props();

	// The props object itself, not the rest proxy, as in `Toggle.Root`: the radio reads every
	// prop from it, as it is, for its life.
	// svelte-ignore state_referenced_locally
	const state = new RadioItemState(
		(browser ? props.valueOf() : { ...props, element }) as RadioItemProps,
		generatedId,
		useRadioGroupContext()
	);
	onDestroy(() => state.unregister());
	setRadioGroupItemContext(state);

	// The client renders the radio without a spread (see `syncRest`); the server renders the same
	// attributes with one. `browser` is a constant of the build, read here so that a bundler drops
	// the server copy; `sync` sets the tab stop and `aria-checked` of the client element. Both
	// snippets take the state as their argument, so Svelte makes them once for every radio, not
	// once per radio.
	const render = browser ? clientRadio : serverRadio;
</script>

{#snippet clientRadio(state: RadioItemState)}
	<input
		tabindex="-1"
		type="radio"
		aria-hidden="true"
		data-radio-group-input="true"
		onclick={stopHiddenInputClick}
		onchange={handleRadioEvent}
		onfocusin={forwardHiddenInputFocus}
		style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
	/><!-- svelte-ignore a11y_role_has_required_aria_props, a11y_interactive_supports_focus --><span
		role="radio"
		data-radio-group-item="true"
		onclick={handleRadioEvent}
		onkeydown={handleRadioEvent}
		onkeyup={handleRadioEvent}
		onpointerdown={handleRadioEvent}
		onpointerup={handleRadioEvent}
		onpointerover={handleRadioEvent}
		onpointerout={handleRadioEvent}
		onfocusin={handleRadioEvent}
		onfocusout={handleRadioEvent}
	>
		{@render syncedContent(state)}
	</span>
{/snippet}

{#snippet serverRadio(state: RadioItemState)}
	<input {...state.serverInput()} /><span {...state.serverRoot()}>
		{@render (state.props.children as Snippet | undefined)?.()}
	</span>
{/snippet}

{@render render(state)}
