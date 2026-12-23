<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Drawer } from '../../drawer/index.js';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';
	import DatePicker from '../index.js';
	import DateRangePicker from '../../daterangepicker/index.js';

	type Props = {
		locale?: string;
		defaultValue?: string;
		variant?: 'single' | 'two' | 'dialog' | 'drawer' | 'range-dialog';
	};

	let { locale = 'en-US', defaultValue = '2026-02-10', variant = 'single' }: Props = $props();

	let first = $state<string | null>('');
	let second = $state<string | null>('');
	let range = $state('');
</script>

{#snippet picker(id: string, label: string, onChange: (value: string | null) => void)}
	<DatePicker.Root {defaultValue} {onChange}>
		<DatePicker.Input class="date-picker-input" aria-label={label} data-picker={id}>
			{#snippet children(segment)}
				<DatePicker.Segment class="date-picker-segment" {segment} />
			{/snippet}
		</DatePicker.Input>
		<DatePicker.Trigger aria-label="Open {label}">Open {label}</DatePicker.Trigger>
		<DatePicker.Popover class="date-picker-popover" aria-label="{label} calendar">
			<DatePicker.Calendar class="date-picker-calendar">
				<DatePicker.TriggerPrevious />
				<DatePicker.Heading />
				<DatePicker.TriggerNext />
				<DatePicker.Grid>
					<DatePicker.GridHeader>
						{#snippet children(dayLabel: string)}
							<DatePicker.HeaderCell>{dayLabel}</DatePicker.HeaderCell>
						{/snippet}
					</DatePicker.GridHeader>
					<DatePicker.GridBody>
						{#snippet children(date: string)}
							<DatePicker.BodyCell {date} />
						{/snippet}
					</DatePicker.GridBody>
				</DatePicker.Grid>
			</DatePicker.Calendar>
		</DatePicker.Popover>
	</DatePicker.Root>
{/snippet}

{#snippet rangePicker()}
	<DateRangePicker.Root
		defaultValue={{ start: '2026-02-10', end: '2026-02-12' }}
		onChange={(value) => (range = value ? `${value.start}/${value.end}` : '')}
	>
		<DateRangePicker.Input part="start" class="date-range-picker-input" aria-label="Start date">
			{#snippet children(segment)}
				<DateRangePicker.Segment part="start" {segment} />
			{/snippet}
		</DateRangePicker.Input>
		<DateRangePicker.Input part="end" class="date-range-picker-input" aria-label="End date">
			{#snippet children(segment)}
				<DateRangePicker.Segment part="end" {segment} />
			{/snippet}
		</DateRangePicker.Input>
		<DateRangePicker.Trigger>Open range</DateRangePicker.Trigger>
		<DateRangePicker.Popover class="date-range-picker-popover" aria-label="Range calendar">
			<DateRangePicker.Calendar class="date-range-picker-calendar">
				<DateRangePicker.TriggerPrevious />
				<DateRangePicker.Heading />
				<DateRangePicker.TriggerNext />
				<DateRangePicker.Grid>
					<DateRangePicker.GridHeader>
						{#snippet children(dayLabel: string)}
							<DateRangePicker.HeaderCell>{dayLabel}</DateRangePicker.HeaderCell>
						{/snippet}
					</DateRangePicker.GridHeader>
					<DateRangePicker.GridBody>
						{#snippet children(date: string)}
							<DateRangePicker.BodyCell {date} />
						{/snippet}
					</DateRangePicker.GridBody>
				</DateRangePicker.Grid>
			</DateRangePicker.Calendar>
		</DateRangePicker.Popover>
	</DateRangePicker.Root>
{/snippet}

<div data-testid="wrapper">
	<LocaleProvider {locale}>
		{#if variant === 'single'}
			{@render picker('first', 'Date', (value) => (first = value))}
		{:else if variant === 'two'}
			{@render picker('first', 'First date', (value) => (first = value))}
			{@render picker('second', 'Second date', (value) => (second = value))}
		{:else if variant === 'dialog'}
			<Dialog.Root>
				<Dialog.Trigger>Open dialog</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Overlay />
					<Dialog.Content>
						<Dialog.Title>Pick a date</Dialog.Title>
						{@render picker('first', 'Date', (value) => (first = value))}
						<Dialog.Close>Close dialog</Dialog.Close>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		{:else if variant === 'range-dialog'}
			<Dialog.Root>
				<Dialog.Trigger>Open dialog</Dialog.Trigger>
				<Dialog.Portal>
					<Dialog.Overlay />
					<Dialog.Content>
						<Dialog.Title>Pick a range</Dialog.Title>
						{@render rangePicker()}
						<Dialog.Close>Close dialog</Dialog.Close>
					</Dialog.Content>
				</Dialog.Portal>
			</Dialog.Root>
		{:else}
			<Drawer.Root side="bottom">
				<Drawer.Trigger>Open drawer</Drawer.Trigger>
				<Drawer.Portal>
					<Drawer.Overlay />
					<Drawer.Content>
						<Drawer.Title>Pick a date</Drawer.Title>
						<Drawer.Body>
							{@render picker('first', 'Date', (value) => (first = value))}
						</Drawer.Body>
						<Drawer.Close>Close drawer</Drawer.Close>
					</Drawer.Content>
				</Drawer.Portal>
			</Drawer.Root>
		{/if}
	</LocaleProvider>
</div>

<p data-testid="first-value">{first}</p>
<p data-testid="second-value">{second}</p>
<p data-testid="range-value">{range}</p>
