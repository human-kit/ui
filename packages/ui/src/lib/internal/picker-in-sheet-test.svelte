<script lang="ts">
	import { untrack } from 'svelte';
	import DatePicker from '../datepicker/index.js';
	import DateRangePicker from '../daterangepicker/index.js';
	import Drawer from '../drawer/index.js';
	import TimePicker from '../timepicker/index.js';

	type Props = {
		kind: 'date' | 'range' | 'time';
		/** The time picker starts empty, and its wheels start at this time. */
		placeholderValue?: string;
		minValue?: string;
		onTimeChange?: (value: string | null) => void;
		initialRange?: { start: string; end: string } | null;
	};
	let { kind, placeholderValue, minValue, onTimeChange, initialRange = null }: Props = $props();
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
	let value = $state<string | null>('2026-06-15');
	let time = $state(untrack(() => (placeholderValue ? null : '09:30')));
	let range = $state(untrack(() => initialRange));
</script>

{#snippet datePanel()}
	<DatePicker.Popover positioning={false} role="group">
		<DatePicker.Calendar>
			<DatePicker.Grid><DatePicker.GridHeader /><DatePicker.GridBody /></DatePicker.Grid>
		</DatePicker.Calendar>
	</DatePicker.Popover>
{/snippet}

{#snippet rangePanel()}
	<DateRangePicker.Popover positioning={false} role="group">
		<DateRangePicker.Calendar>
			{#snippet children({ range, isPickingEnd })}
				<p data-testid="state">{range?.start}/{range?.end}/{isPickingEnd}</p>
				<DateRangePicker.Grid>
					<DateRangePicker.GridHeader /><DateRangePicker.GridBody />
				</DateRangePicker.Grid>
			{/snippet}
		</DateRangePicker.Calendar>
	</DateRangePicker.Popover>
{/snippet}

{#snippet timePanel()}
	<TimePicker.Popover positioning={false} role="group"
		><TimePicker.Clock class="wheels" /></TimePicker.Popover
	>
{/snippet}

{#snippet sheet(content: import('svelte').Snippet)}
	<Drawer.Root bind:open triggerRef={trigger}>
		<Drawer.Portal>
			<Drawer.Overlay data-testid="overlay" />
			<Drawer.Content>
				<Drawer.Title>Sheet</Drawer.Title>
				<Drawer.Close>Done</Drawer.Close>
				{@render content()}
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{/snippet}

{#if kind === 'date'}
	<DatePicker.Root bind:open bind:value openOnTouch>
		<DatePicker.Input aria-label="Date" />
		<DatePicker.Trigger bind:element={trigger}>Open</DatePicker.Trigger>
		{@render sheet(datePanel)}
	</DatePicker.Root>
	<output>{value}</output>
{:else if kind === 'range'}
	<DateRangePicker.Root bind:open bind:value={range} openOnTouch closeOnSelect={false}>
		<DateRangePicker.Input part="start" aria-label="Start" />
		<DateRangePicker.Input part="end" aria-label="End" />
		<DateRangePicker.Trigger bind:element={trigger}>Open</DateRangePicker.Trigger>
		{@render sheet(rangePanel)}
	</DateRangePicker.Root>
	<output>{range ? `${range.start}/${range.end}` : 'null'}</output>
{:else}
	<form>
		<TimePicker.Root
			bind:open
			bind:value={time}
			{placeholderValue}
			{minValue}
			onChange={onTimeChange}
			openOnTouch
		>
			<TimePicker.Input aria-label="Time" name="time" />
			<TimePicker.Trigger bind:element={trigger}>Open</TimePicker.Trigger>
			{@render sheet(timePanel)}
		</TimePicker.Root>
	</form>
	<output>{time ?? 'null'}</output>
{/if}

<style>
	:global(.wheels [role='spinbutton']) {
		height: 120px;
	}
	:global(.wheels [data-wheel-item]) {
		height: 40px;
	}
</style>
