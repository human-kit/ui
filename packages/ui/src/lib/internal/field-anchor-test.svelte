<script lang="ts">
	import { DatePicker } from '../datepicker/index.js';
	import { DateRangePicker } from '../daterangepicker/index.js';
	import { TimePicker } from '../timepicker/index.js';
	import type { Placement } from '../primitives/floating.js';

	type Props = {
		picker: 'date' | 'range' | 'time';
		placement?: Placement;
		/** Puts the input and the trigger in an element of their own, as a field with a border does. */
		wrapper?: boolean;
		/** Puts the trigger before the input. */
		triggerFirst?: boolean;
		/** Puts the trigger in a row below the input, at the start of it. */
		triggerBelow?: boolean;
		/** Hides the trigger with `display: none`. */
		hiddenTrigger?: boolean;
	};

	let {
		picker,
		placement,
		wrapper = true,
		triggerFirst = false,
		triggerBelow = false,
		hiddenTrigger = false
	}: Props = $props();

	let open = $state(false);
	const Parts = $derived(
		{ date: DatePicker, range: DateRangePicker, time: TimePicker }[picker]
	) as typeof DatePicker;
	const row = $derived(
		triggerBelow
			? 'width: max-content'
			: 'display: flex; width: max-content; gap: 4px; align-items: center'
	);
	const inputStyle = $derived(`display: flex; margin-left: ${triggerBelow ? 60 : 0}px`);
</script>

{#snippet trigger()}
	<Parts.Trigger style={hiddenTrigger ? 'display: none' : 'width: 24px; height: 40px; padding: 0'}>
		▾
	</Parts.Trigger>
{/snippet}

{#snippet input()}
	{#if picker === 'range'}
		<DateRangePicker.Input part="start" aria-label="Start" style={inputStyle} />
		<DateRangePicker.Input part="end" aria-label="End" style={inputStyle} />
	{:else if picker === 'date'}
		<DatePicker.Input aria-label="Date" style={inputStyle} />
	{:else}
		<TimePicker.Input aria-label="Time" style={inputStyle} />
	{/if}
{/snippet}

{#snippet field()}
	{#if triggerFirst}{@render trigger()}{/if}
	{@render input()}
	{#if !triggerFirst}{@render trigger()}{/if}
{/snippet}

<button type="button" onclick={() => (open = true)}>Open</button>
<div style="display: flex; justify-content: center; padding-top: 20px; font: 14px monospace">
	<Parts.Root bind:open closeOnSelect={false} class={wrapper ? '' : 'field-row'}>
		{#if wrapper}
			<div style="{row}; padding: 6px; border: 1px solid">{@render field()}</div>
		{:else}
			{@render field()}
		{/if}
		<Parts.Popover {placement} aria-label="Panel">
			<div style="width: 40px; height: 40px"></div>
		</Parts.Popover>
	</Parts.Root>
</div>

<style>
	:global(.field-row) {
		display: flex;
		width: max-content;
		gap: 4px;
		align-items: center;
	}
</style>
