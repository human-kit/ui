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
		/** Rendered after the columns, for example `TimePicker.Axis`. */
		children?: Snippet;
		class?: string;
	};

	let {
		column: columnSnippet,
		children,
		class: className = '',
		...restProps
	}: TimePickerClockProps = $props();

	// A part inside the clock, such as the axis, positions itself against the clock.
	function hasExplicitPositionClass(value: string): boolean {
		return /(^|\s)(?:[\w-]+:)*(?:static|fixed|absolute|relative|sticky)(?:\s|$)/.test(value);
	}

	const resolvedClassName = $derived.by(() => {
		const trimmed = className.trim();
		if (trimmed.length === 0) return 'relative';
		if (hasExplicitPositionClass(trimmed)) return trimmed;
		return `${trimmed} relative`;
	});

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
		getPlaceholderWheelValue: wheel.getPlaceholderWheelValue,
		getWheelOptions: wheel.getWheelOptions,
		getSegmentLabel: timePicker.getSegmentLabel
	};

	setClockContext(context);

	const visibleColumns = $derived.by(() =>
		resolveVisibleColumns(context.granularity, context.hourCycle, context.getSegmentLabel)
	);
</script>

<div class={resolvedClassName} data-clock="true" {...restProps}>
	{#each visibleColumns as col (col.type)}
		{#if columnSnippet}
			{@render columnSnippet(col)}
		{:else}
			<ClockWheelColumn type={col.type} />
		{/if}
	{/each}
	{#if children}
		{@render children()}
	{/if}
</div>
