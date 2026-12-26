<script lang="ts" module>
	export type CalendarYearItem = {
		/** The year as a number. */
		year: number;
		/** The year in the locale of the calendar. */
		label: string;
		/** True when the selected date, or an end of the selected range, is in this year. */
		selected: boolean;
		/** True for the year of the visible month. */
		current: boolean;
		/** True for the year of today. */
		today: boolean;
		/** True when the bounds exclude every day of this year. */
		disabled: boolean;
	};
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { CALENDAR_SELECT_YEAR, localize } from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { getTodayUtcDate } from '../root/date-utils.js';
	import {
		formatYear,
		isYearDisabled,
		isYearSelected,
		moveYearTarget,
		pickYear,
		resolveYearRange,
		scrollToItem,
		watchEscape,
		yearOf
	} from '../root/view-utils.js';
	import CalendarViewCell from '../view-cell/calendar-view-cell.svelte';

	type CalendarYearGridProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** The number of years in a row. */
		columns?: number;
		/** CSS class names of each year cell. */
		cellClass?: string;
		/** The content of a year cell. The default content is the year. */
		children?: Snippet<[CalendarYearItem]>;
		element?: HTMLDivElement | null;
	};

	let {
		columns = 4,
		cellClass = '',
		class: className = '',
		children,
		element = $bindable(),
		style,
		onscroll,
		'aria-label': ariaLabel,
		...restProps
	}: CalendarYearGridProps = $props();

	const calendar = useCalendarContext();
	const active = $derived(calendar.view === 'years');
	const columnCount = $derived(Math.max(1, Math.floor(columns)));
	const todayYear = getTodayUtcDate().getUTCFullYear();
	const label = $derived(ariaLabel ?? localize(calendar.locale, CALENDAR_SELECT_YEAR));

	// Two numbers, so that a move of the focus inside the list does not rebuild the list.
	const range = $derived.by(() => {
		const include = [calendar.navYear, calendar.months[0].monthStart.getUTCFullYear()];
		for (const date of [
			calendar.selectedValue,
			calendar.rangeValue?.start,
			calendar.rangeValue?.end
		]) {
			if (date) include.push(yearOf(date)!);
		}
		return resolveYearRange(
			yearOf(calendar.minValue),
			yearOf(calendar.maxValue),
			todayYear,
			include
		);
	});
	const first = $derived(range.first);
	const last = $derived(range.last);
	const rows = $derived.by(() => {
		const result: number[][] = [];
		for (let year = first; year <= last; year += columnCount) {
			result.push(
				Array.from({ length: Math.min(columnCount, last - year + 1) }, (_, index) => year + index)
			);
		}
		return result;
	});
	const visibleYear = $derived(calendar.months[0].monthStart.getUTCFullYear());

	$effect(() => (element ? watchEscape(element, calendar) : undefined));

	// The list opens with the focus target in the middle, in the same frame: the effect runs after
	// the nodes exist and before the browser paints. A target near an end stays at that end.
	$effect(() => {
		if (!element) return;
		const target = element.querySelector<HTMLElement>('[tabindex="0"]');
		untrack(() => {
			if (target && element) scrollToItem(element, target, 'center');
			measureOverflow();
		});
	});

	// Tells the consumer that the list has more rows before or after the rows in view, so that it
	// can show an edge fade. Two booleans, so that a scroll changes the markup only at an edge.
	let overflowStart = $state(false);
	let overflowEnd = $state(false);

	function measureOverflow() {
		if (!element) return;
		overflowStart = element.scrollTop > 1;
		overflowEnd = element.scrollTop + element.clientHeight < element.scrollHeight - 1;
	}

	// A page of the list is the rows in view, so a few presses of PageUp reach far years.
	function pageSize(): number {
		const body = element?.querySelector('tbody');
		const firstRow = body?.rows[0];
		const secondRow = body?.rows[1];
		const rowHeight = firstRow && secondRow ? secondRow.offsetTop - firstRow.offsetTop : 0;
		const visibleRows = element && rowHeight > 0 ? Math.floor(element.clientHeight / rowHeight) : 0;
		return Math.max(1, visibleRows || 5) * columnCount;
	}

	function handleNavigate(event: KeyboardEvent) {
		const rtl = isRtl(element);
		const year = calendar.navYear;
		const rowStart = first + Math.floor((year - first) / columnCount) * columnCount;
		let next: number;
		// An arrow at the edge of the list stays where it is. A page or an end key stops at the edge.
		let clamps = true;
		switch (event.key) {
			case 'ArrowRight':
				next = year + (rtl ? -1 : 1);
				clamps = false;
				break;
			case 'ArrowLeft':
				next = year + (rtl ? 1 : -1);
				clamps = false;
				break;
			case 'ArrowDown':
				next = year + columnCount;
				clamps = false;
				break;
			case 'ArrowUp':
				next = year - columnCount;
				clamps = false;
				break;
			case 'Home':
				next = event.ctrlKey || event.metaKey ? first : rowStart;
				break;
			case 'End':
				next = event.ctrlKey || event.metaKey ? last : Math.min(rowStart + columnCount - 1, last);
				break;
			case 'PageUp':
				next = year - pageSize();
				break;
			case 'PageDown':
				next = year + pageSize();
				break;
			default:
				return;
		}
		event.preventDefault();
		calendar.setFocusVisible(true);
		if (clamps) next = Math.min(last, Math.max(first, next));
		if (next >= first && next <= last && next !== year) moveYearTarget(calendar, next);
	}
</script>

<!--
	The attributes of a cell, which `calendar-view-cell.svelte` writes. The names are here so that
	`docs:api` keeps them in the table of this part:
	data-current data-disabled data-focus-visible data-focused data-hovered data-pressed
	data-selected data-today data-year
-->
{#if active}
	<div
		bind:this={element}
		class={className}
		data-calendar-years
		data-calendar-scroll
		data-overflow-start={overflowStart || undefined}
		data-overflow-end={overflowEnd || undefined}
		onscroll={(event) => {
			measureOverflow();
			onscroll?.(event);
		}}
		style="overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y;{style
			? ` ${style}`
			: ''}"
		{...restProps}
	>
		<table role="grid" aria-label={label}>
			<tbody>
				{#each rows as row (row[0])}
					<tr>
						{#each row as year (year)}
							{@const item = {
								year,
								label: formatYear(calendar.locale, year),
								selected: isYearSelected(calendar, year),
								current: year === visibleYear,
								today: year === todayYear,
								disabled: isYearDisabled(calendar, year)
							}}
							<CalendarViewCell
								kind="year"
								value={String(year)}
								selected={item.selected}
								current={item.current}
								today={item.today}
								disabled={item.disabled}
								roving={year === calendar.navYear}
								class={cellClass}
								onpick={() => pickYear(calendar, year)}
								onnavigate={handleNavigate}
							>
								{#if children}
									{@render children(item)}
								{:else}
									{item.label}
								{/if}
							</CalendarViewCell>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
