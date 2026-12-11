<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { setClockContext, type ClockContext } from '../../clock/root/context.js';
	import {
		resolveVisibleColumns,
		type ClockColumnInfo
	} from '../../clock/root/resolve-visible-columns.js';
	import ClockWheelColumn from '../../clock/wheel-column/clock-wheel-column.svelte';
	import { createWheelSelection } from '../../clock/root/wheel-selection.js';
	import { useTimePickerContext } from '../root/context.js';

	type TimePickerClockProps = Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> & {
		column?: Snippet<[ClockColumnInfo]>;
		class?: string;
	};

	let {
		column: columnSnippet,
		class: className = '',
		...restProps
	}: TimePickerClockProps = $props();

	const timePicker = useTimePickerContext();
	const wheel = timePicker.installWheel(createWheelSelection);

	const context: ClockContext = {
		get id() {
			return timePicker.id;
		},
		get locale() {
			return timePicker.locale;
		},
		get isDisabled() {
			return timePicker.isDisabled;
		},
		get granularity() {
			return timePicker.granularity;
		},
		get hourCycle() {
			return timePicker.hourCycle;
		},
		get open() {
			return timePicker.open;
		},
		get isInvalidDraft() {
			return timePicker.isInvalidDraft;
		},
		selectWheelValue: wheel.selectWheelValue,
		getSelectedWheelValue: timePicker.getSelectedWheelValue,
		getWheelOptions: wheel.getWheelOptions,
		getSegmentLabel: timePicker.getSegmentLabel
	};

	setClockContext(context);

	const visibleColumns = $derived.by(() =>
		resolveVisibleColumns(context.granularity, context.hourCycle, context.getSegmentLabel)
	);
</script>

<div class={className} data-clock="true" {...restProps}>
	{#each visibleColumns as col (col.type)}
		{#if columnSnippet}
			{@render columnSnippet(col)}
		{:else}
			<ClockWheelColumn type={col.type} />
		{/if}
	{/each}
</div>
