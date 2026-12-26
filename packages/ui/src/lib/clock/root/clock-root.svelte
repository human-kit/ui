<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { setClockContext, type ClockContext } from './context.js';
	import { resolveVisibleColumns, type ClockColumnInfo } from './resolve-visible-columns.js';
	import { createTimeSelectionState } from './create-time-selection-state.svelte.js';
	import { createWheelSelection } from './wheel-selection.js';
	import ClockWheelColumn from '../wheel-column/clock-wheel-column.svelte';
	import type {
		TimePickerGranularity,
		TimePickerHourCycle,
		TimePickerTimeValue
	} from './time-utils.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	type ClockRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> & {
		id?: string;
		value?: TimePickerTimeValue | null;
		defaultValue?: TimePickerTimeValue | null;
		onChange?: (value: TimePickerTimeValue | null) => void;
		minValue?: TimePickerTimeValue;
		maxValue?: TimePickerTimeValue;
		hourCycle?: TimePickerHourCycle;
		granularity?: TimePickerGranularity;
		/**
		 * The time that the wheels show while there is no value. It is never the value: the first
		 * change of a wheel takes the other units from it. It must be on the steps of the wheels.
		 */
		placeholderValue?: string;
		hourStep?: number;
		minuteStep?: number;
		secondStep?: number;
		disabled?: boolean;
		column?: Snippet<[ClockColumnInfo]>;
		children?: Snippet;
		class?: string;
		element?: HTMLDivElement | null;
		'aria-label'?: string;
	};

	const generatedInstanceId = $props.id();

	let {
		id,
		value: valueProp = $bindable(),
		defaultValue,
		onChange,
		minValue,
		maxValue,
		hourCycle,
		granularity = 'minute',
		placeholderValue,
		hourStep = 1,
		minuteStep = 1,
		secondStep = 1,
		disabled = false,
		column: columnSnippet,
		children,
		class: className = '',
		element = $bindable(),
		'aria-label': ariaLabel,
		...restProps
	}: ClockRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	let rootRef: HTMLDivElement | null = $state(null);

	$effect(() => {
		element = rootRef;
	});

	function hasExplicitPositionClass(value: string): boolean {
		return /(^|\s)(?:[\w-]+:)*(?:static|fixed|absolute|relative|sticky)(?:\s|$)/.test(value);
	}

	const resolvedClassName = $derived.by(() => {
		const trimmed = className.trim();
		if (trimmed.length === 0) return 'relative';
		if (hasExplicitPositionClass(trimmed)) return trimmed;
		return `${trimmed} relative`;
	});

	const instanceId = untrack(() => id) ?? generatedInstanceId;

	const timeSelection = createTimeSelectionState({
		value: () => keptValue.value,
		defaultValue: () => defaultValue,
		writeValue: (next) => {
			keptValue.value = next;
		},
		onChange: (next) => onChange?.(next),
		minValue: () => minValue,
		maxValue: () => maxValue,
		hourCycle: () => hourCycle,
		granularity: () => granularity,
		placeholderValue: () => placeholderValue,
		hourStep: () => hourStep,
		minuteStep: () => minuteStep,
		secondStep: () => secondStep,
		isEditable: () => !disabled
	});
	const wheel = createWheelSelection(timeSelection);

	const context: ClockContext = {
		get id() {
			return instanceId;
		},
		get locale() {
			return timeSelection.locale;
		},
		get isDisabled() {
			return disabled;
		},
		get granularity() {
			return granularity;
		},
		get hourCycle() {
			return timeSelection.hourCycle;
		},
		get open() {
			return true;
		},
		get isInvalidDraft() {
			return timeSelection.isInvalidDraft;
		},
		selectWheelValue: wheel.selectWheelValue,
		getSelectedWheelValue: timeSelection.getSelectedWheelValue,
		getPlaceholderWheelValue: wheel.getPlaceholderWheelValue,
		getWheelOptions: wheel.getWheelOptions,
		getSegmentLabel: timeSelection.getSegmentLabel
	};

	setClockContext(context);

	const visibleColumns = $derived.by(() =>
		resolveVisibleColumns(granularity, timeSelection.hourCycle, timeSelection.getSegmentLabel)
	);
</script>

<div
	bind:this={rootRef}
	id={instanceId}
	class={resolvedClassName}
	role="group"
	aria-label={ariaLabel}
	data-clock="true"
	data-invalid={timeSelection.isInvalidDraft || undefined}
	{...restProps}
>
	{#if columnSnippet}
		{#each visibleColumns as col (col.type)}
			{@render columnSnippet(col)}
		{/each}
		{#if children}
			{@render children()}
		{/if}
	{:else if children}
		{@render children()}
	{:else}
		{#each visibleColumns as col (col.type)}
			<ClockWheelColumn type={col.type} />
		{/each}
	{/if}
</div>
