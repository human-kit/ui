<script lang="ts">
	import DatePicker from '../index.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';

	type Props = {
		defaultValue?: string;
		minValue?: string;
		maxValue?: string;
		locale?: string;
		triggers?: 'heading' | 'split';
	};

	let {
		defaultValue = '2026-02-10',
		minValue,
		maxValue,
		locale = 'en-US',
		triggers = 'heading'
	}: Props = $props();

	let selectedValue = $state<string | null>('');
</script>

<LocaleProvider {locale}>
	<DatePicker.Root
		{defaultValue}
		{minValue}
		{maxValue}
		onChange={(nextValue) => {
			selectedValue = nextValue;
		}}
	>
		<DatePicker.Input aria-label="Date input">
			{#snippet children(segment)}
				<DatePicker.Segment {segment} />
			{/snippet}
		</DatePicker.Input>
		<DatePicker.Trigger>Open calendar</DatePicker.Trigger>

		<DatePicker.Popover aria-label="Calendar">
			<DatePicker.Calendar>
				<DatePicker.TriggerPrevious>Previous</DatePicker.TriggerPrevious>
				{#if triggers === 'split'}
					<DatePicker.ViewTrigger target="month" />
					<DatePicker.ViewTrigger target="year" />
				{:else}
					<DatePicker.ViewTrigger />
				{/if}
				<DatePicker.TriggerNext>Next</DatePicker.TriggerNext>
				<DatePicker.Grid>
					<DatePicker.GridHeader />
					<DatePicker.GridBody />
				</DatePicker.Grid>
				<DatePicker.YearGrid style="height: 160px" cellClass="cell" />
				<DatePicker.MonthGrid cellClass="cell" />
			</DatePicker.Calendar>
		</DatePicker.Popover>
	</DatePicker.Root>
	<output data-testid="value">{selectedValue}</output>
</LocaleProvider>

<style>
	:global(.cell) {
		display: block;
		height: 40px;
		width: 48px;
	}
</style>
