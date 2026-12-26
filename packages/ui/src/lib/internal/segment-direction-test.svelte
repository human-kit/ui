<script lang="ts">
	import { Clock } from '../clock/index.js';
	import DatePicker from '../datepicker/index.js';
	import DateRangePicker from '../daterangepicker/index.js';
	import LocaleProvider from '../locale-provider/locale-provider.svelte';
	import TimePicker from '../timepicker/index.js';

	type Props = {
		part: 'date' | 'range' | 'time' | 'clock';
		locale: string;
		dir?: 'ltr' | 'rtl';
		/** The `dir` that an app puts on the group itself. */
		groupDir?: 'ltr' | 'rtl';
		hourCycle?: 12 | 24;
		seconds?: boolean;
		empty?: boolean;
		stacked?: boolean;
		/** The app writes the separators itself, without `Segment`. */
		ownSeparators?: boolean;
		/** More styles of the group. */
		groupStyle?: string;
	};

	let {
		part,
		locale,
		dir = 'rtl',
		groupDir,
		hourCycle = 24,
		seconds = false,
		empty = false,
		stacked = false,
		ownSeparators = false,
		groupStyle = ''
	}: Props = $props();

	const group = $derived({
		dir: groupDir,
		style: 'display: inline-flex; gap: 2px; padding: 4px;' + groupStyle
	});
	const granularity = $derived(seconds ? 'second' : 'minute');
	const row = $derived(`display: flex; gap: 8px; flex-direction: ${stacked ? 'column' : 'row'};`);
</script>

<div {dir} data-direction-page style="font: 16px sans-serif; width: 500px;">
	<LocaleProvider {locale}>
		{#if part === 'date'}
			<DatePicker.Root defaultValue={empty ? null : '2026-12-14'}>
				<div style={row}>
					<DatePicker.Input {...group} aria-label="Date">
						{#snippet children(segment)}
							{#if ownSeparators && segment.type === 'literal'}
								<b data-type="literal">{segment.text}</b>
							{:else}
								<DatePicker.Segment {segment} />
							{/if}
						{/snippet}
					</DatePicker.Input>
					<DatePicker.Trigger data-testid="trigger">Open</DatePicker.Trigger>
				</div>
			</DatePicker.Root>
		{:else if part === 'range'}
			<DateRangePicker.Root defaultValue={{ start: '2026-12-14', end: '2026-12-20' }}>
				<div style={row}>
					{#each ['start', 'end'] as const as side (side)}
						<DateRangePicker.Input {...group} part={side} aria-label={side} data-testid={side}>
							{#snippet children(segment)}
								<DateRangePicker.Segment part={side} {segment} />
							{/snippet}
						</DateRangePicker.Input>
					{/each}
					<DateRangePicker.Trigger data-testid="trigger">Open</DateRangePicker.Trigger>
				</div>
			</DateRangePicker.Root>
		{:else if part === 'time'}
			<TimePicker.Root {hourCycle} {granularity} defaultValue={empty ? null : '09:30:45'}>
				<div style={row}>
					<TimePicker.Input {...group} aria-label="Time">
						{#snippet children(segment)}
							{#if ownSeparators && segment.type === 'literal'}
								<b data-type="literal">{segment.text}</b>
							{:else}
								<TimePicker.Segment {segment} />
							{/if}
						{/snippet}
					</TimePicker.Input>
					<TimePicker.Trigger data-testid="trigger">Open</TimePicker.Trigger>
				</div>
			</TimePicker.Root>
		{:else}
			<Clock.Root
				{hourCycle}
				{granularity}
				defaultValue="09:30:45"
				class="clock"
				aria-label="Time"
			/>
		{/if}
	</LocaleProvider>
</div>

<style>
	:global(.clock) {
		display: flex;
		height: 160px;
		gap: 8px;
	}
</style>
