<!-- The field for one value of a condition. A date uses the DatePicker of the library. -->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { DatePicker } from '../../datepicker/index.js';
	import Input from '../../input/input.svelte';
	import type { FilterType } from './model.js';

	let {
		type,
		label,
		value,
		onvalue
	}: {
		type: FilterType;
		label: string;
		value: unknown;
		/** `typed` is true while the user types, so the change can wait. */
		onvalue: (value: unknown, typed: boolean) => void;
	} = $props();

	// The text that the user types. The model holds the number, and `1.` must stay while they type.
	let text = $state('');
	let sent: unknown;
	$effect.pre(() => {
		if (value !== sent) {
			sent = value;
			text = value === undefined || value === null ? '' : String(value);
		}
	});
	function type_(next: string) {
		text = next;
		let out: unknown = next;
		if (type === 'number') {
			const n = Number(next.trim().replace(',', '.'));
			out = next.trim() && Number.isFinite(n) ? n : undefined;
		} else if (type === 'bigint') out = /^-?\d+$/.test(next.trim()) ? next.trim() : undefined;
		sent = out;
		onvalue(out, true);
	}
</script>

{#if type === 'date'}
	<DatePicker.Root
		value={typeof value === 'string' ? value.slice(0, 10) : null}
		onChange={(next) => onvalue(next ?? undefined, false)}
		aria-label={label}
	>
		<div class="hkg-in hkg-date hkg-grow">
			<DatePicker.Input aria-label={label}>
				{#snippet children(segment)}
					<!-- Two digits for the day and the month, as dates show in cells. -->
					<DatePicker.Segment
						segment={segment.type === 'literal' || segment.isPlaceholder
							? segment
							: { ...segment, text: segment.text.padStart(2, '0') }}
						class="hkg-seg"
					/>
				{/snippet}
			</DatePicker.Input>
			<DatePicker.Trigger class="hkg-date-button" aria-label={label}
				><Icon name="calendar" /></DatePicker.Trigger
			>
		</div>
		<DatePicker.Popover class="hkg-panel hkg-calendar-box" data-fit>
			<DatePicker.Calendar class="hkg-calendar">
				<div class="hkg-calendar-head">
					<DatePicker.TriggerPrevious class="hkg-btn hkg-icon" data-plain
						><Icon name="previous" /></DatePicker.TriggerPrevious
					>
					<DatePicker.Heading class="hkg-calendar-title" />
					<DatePicker.TriggerNext class="hkg-btn hkg-icon" data-plain
						><Icon name="next" /></DatePicker.TriggerNext
					>
				</div>
				<DatePicker.Grid class="hkg-calendar-grid">
					<DatePicker.GridHeader>
						{#snippet children(name)}
							<DatePicker.HeaderCell class="hkg-day-name">{name}</DatePicker.HeaderCell>
						{/snippet}
					</DatePicker.GridHeader>
					<DatePicker.GridBody>
						{#snippet children(date)}
							<DatePicker.BodyCell {date} class="hkg-day" />
						{/snippet}
					</DatePicker.GridBody>
				</DatePicker.Grid>
			</DatePicker.Calendar>
		</DatePicker.Popover>
	</DatePicker.Root>
{:else}
	<Input
		class="hkg-in hkg-grow"
		aria-label={label}
		inputmode={type === 'number' || type === 'bigint' ? 'decimal' : 'text'}
		autocomplete="off"
		value={text}
		oninput={(e) => type_(e.currentTarget.value)}
	/>
{/if}

<style>
	:global(:where(.hkg-date)) {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding-inline-end: 0.125rem;
	}
	:global(:where(.hkg-date > [role='group'])) {
		display: flex;
		flex: 1;
		align-items: center;
	}
	:global(:where(.hkg-seg)) {
		padding: 0 2px;
		outline: none;
		caret-color: transparent;
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.hkg-seg[data-type='literal'])) {
		padding: 0;
	}
	:global(:where(.hkg-seg:is([data-placeholder], [data-type='literal']))) {
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
	}
	:global(:where(.hkg-seg[data-focused], .hkg-seg:focus)) {
		background: var(--hkg-ink);
		color: var(--hkg-paper);
	}
	:global(:where(.hkg-date-button)) {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		cursor: pointer;
	}
	:global(:where(.hkg-date-button:focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	:global(:where(.hkg-calendar-box)) {
		padding: 0.5rem;
	}
	:global(:where(.hkg-calendar-head)) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.25rem;
	}
	:global(:where(.hkg-calendar-title)) {
		font-size: 0.875rem;
		font-weight: 500;
		text-align: center;
	}
	:global(:where(.hkg-calendar-grid, .hkg-calendar-grid table)) {
		border-collapse: separate;
		border-spacing: 2px;
	}
	:global(:where(.hkg-day-name)) {
		height: 2rem;
		padding: 0;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		font-size: 0.75rem;
		font-weight: 500;
		text-align: center;
	}
	:global(:where(.hkg-day)) {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		border-radius: var(--hkg-radius, 5px);
		outline: none;
		font-size: 0.875rem;
		cursor: pointer;
	}
	:global(:where(.hkg-day[data-today])) {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	:global(:where(.hkg-day[data-outside-month])) {
		opacity: 0.4;
	}
	@media (hover: hover) {
		:global(:where(.hkg-day:hover)) {
			background: color-mix(in srgb, var(--hkg-ink) 4%, var(--hkg-paper));
		}
	}
	:global(:where(.hkg-day[data-selected='true'])) {
		background: var(--hkg-ink);
		color: var(--hkg-paper);
	}
	:global(:where(.hkg-day:is(:focus-visible, [data-focus-visible]))) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: 1px;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-day)) {
			width: min(2.5rem, 12vw);
			height: 2.5rem;
		}
		:global(:where(.hkg-date)) {
			font-size: 16px;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-day[data-selected='true'], .hkg-seg:focus)) {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}
	}
</style>
