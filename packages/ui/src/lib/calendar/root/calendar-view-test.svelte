<script lang="ts">
	import Calendar from '../index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import type { CalendarRangeValue, CalendarView } from './context.svelte.js';

	type Props = {
		selectionMode?: 'single' | 'range';
		defaultValue?: string | CalendarRangeValue;
		minValue?: string;
		maxValue?: string;
		visibleMonths?: number;
		locale?: string;
		dir?: 'ltr' | 'rtl';
		/** `heading` is one trigger for the whole heading; `split` is a month trigger and a year trigger. */
		triggers?: 'heading' | 'split';
		initialView?: CalendarView;
		columns?: number;
		onViewChange?: (view: CalendarView) => void;
		disabled?: boolean;
		onChange?: (value: string | CalendarRangeValue) => void;
	};

	let {
		selectionMode = 'single',
		defaultValue,
		minValue,
		maxValue,
		visibleMonths = 1,
		locale = 'en-US',
		dir = 'ltr',
		triggers = 'heading',
		initialView = 'days',
		columns,
		onViewChange,
		disabled = false,
		onChange
	}: Props = $props();

	let view = $state<CalendarView>((() => initialView)());
</script>

<div {dir}>
	<LocaleProvider {locale}>
		<Calendar.Root
			{selectionMode}
			{visibleMonths}
			{minValue}
			{maxValue}
			{disabled}
			defaultValue={defaultValue as never}
			onChange={onChange as never}
			bind:view
			{onViewChange}
			aria-label="Test calendar"
		>
			<Calendar.TriggerPrevious>Previous</Calendar.TriggerPrevious>
			{#if triggers === 'split'}
				<Calendar.ViewTrigger target="month" />
				<Calendar.ViewTrigger target="year" />
			{:else}
				<Calendar.ViewTrigger />
			{/if}
			<Calendar.TriggerNext>Next</Calendar.TriggerNext>
			<Calendar.Grid>
				<Calendar.GridHeader />
				<Calendar.GridBody />
			</Calendar.Grid>
			<Calendar.YearGrid style="height: 160px" {columns} cellClass="cell" />
			<Calendar.MonthGrid {columns} cellClass="cell" />
		</Calendar.Root>
	</LocaleProvider>
	<output data-testid="view">{view}</output>
	<button type="button" data-testid="set-years" onclick={() => (view = 'years')}>Set years</button>
	<button type="button" data-testid="set-days" onclick={() => (view = 'days')}>Set days</button>
</div>

<style>
	:global(.cell) {
		display: block;
		height: 40px;
		width: 48px;
	}
	:global(table) {
		border-collapse: collapse;
	}
	:global(td) {
		padding: 0;
	}
</style>
