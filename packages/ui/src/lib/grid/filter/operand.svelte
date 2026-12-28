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
		<div class="hkg-date hkg-in hkg-grow">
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
			<DatePicker.Trigger class="hkg-btn hkg-icon" aria-label={label}
				><Icon name="calendar" /></DatePicker.Trigger
			>
		</div>
		<DatePicker.Popover class="hkg-panel">
			<DatePicker.Calendar class="hkg-calendar">
				<div class="hkg-row">
					<DatePicker.TriggerPrevious class="hkg-btn hkg-icon"
						><Icon name="previous" /></DatePicker.TriggerPrevious
					>
					<DatePicker.Heading class="hkg-grow" />
					<DatePicker.TriggerNext class="hkg-btn hkg-icon"
						><Icon name="next" /></DatePicker.TriggerNext
					>
				</div>
				<DatePicker.Grid>
					<DatePicker.GridHeader />
					<DatePicker.GridBody />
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
