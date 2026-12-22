<script lang="ts" module>
	export type CalendarMonthItem = {
		/** The year of the month view. */
		year: number;
		/** The month number, from 0 (January) to 11 (December). */
		month: number;
		/** The name of the month in the locale of the calendar, in the style of the grid. */
		label: string;
		/** The full name of the month and the year, in the locale of the calendar. */
		longLabel: string;
		/** True when the selected date, or an end of the selected range, is in this month. */
		selected: boolean;
		/** True for the month that the heading shows: the month of the visible month, in any year. */
		current: boolean;
		/** True for the month of today. */
		today: boolean;
		/** True when the bounds exclude every day of this month. */
		disabled: boolean;
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { CALENDAR_SELECT_MONTH, localize } from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { createUtcDate } from '../../utils/date-only.js';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { formatMonthHeading, getTodayUtcDate } from '../root/date-utils.js';
	import {
		formatMonthName,
		isMonthDisabled,
		isMonthSelected,
		isYearDisabled,
		moveMonthTarget,
		moveYearTarget,
		pickMonth,
		watchEscape,
		type CalendarMonthLabelStyle
	} from '../root/view-utils.js';
	import CalendarViewCell from '../view-cell/calendar-view-cell.svelte';

	type CalendarMonthGridProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** The number of months in a row. */
		columns?: number;
		/** The style of the month names. */
		monthStyle?: CalendarMonthLabelStyle;
		/** CSS class names of each month cell. */
		cellClass?: string;
		/** The content of a month cell. The default content is the name of the month. */
		children?: Snippet<[CalendarMonthItem]>;
		element?: HTMLDivElement | null;
	};

	let {
		columns = 3,
		monthStyle = 'short',
		cellClass = '',
		class: className = '',
		children,
		element = $bindable<HTMLDivElement | null>(null),
		'aria-label': ariaLabel,
		...restProps
	}: CalendarMonthGridProps = $props();

	const calendar = useCalendarContext();
	const active = $derived(calendar.view === 'months');
	const columnCount = $derived(Math.max(1, Math.floor(columns)));
	const today = getTodayUtcDate();
	const label = $derived(ariaLabel ?? localize(calendar.locale, CALENDAR_SELECT_MONTH));
	const visibleMonth = $derived(calendar.months[0].monthStart);
	$effect(() => (element ? watchEscape(element, calendar) : undefined));

	const rows = $derived.by(() => {
		const result: number[][] = [];
		for (let month = 0; month < 12; month += columnCount) {
			result.push(
				Array.from({ length: Math.min(columnCount, 12 - month) }, (_, index) => month + index)
			);
		}
		return result;
	});

	// The nearest month that the bounds allow, from `month` towards `direction` or the other way.
	function nearestEnabled(year: number, month: number, direction: 1 | -1): number {
		for (let step = month; step >= 0 && step < 12; step += direction) {
			if (!isMonthDisabled(calendar, year, step)) return step;
		}
		for (let step = month; step >= 0 && step < 12; step -= direction) {
			if (!isMonthDisabled(calendar, year, step)) return step;
		}
		return month;
	}

	function handleNavigate(event: KeyboardEvent) {
		const rtl = isRtl(element);
		const month = calendar.navMonth;
		const year = calendar.navYear;
		const rowStart = Math.floor(month / columnCount) * columnCount;
		let next: number;
		switch (event.key) {
			case 'ArrowRight':
				next = month + (rtl ? -1 : 1);
				break;
			case 'ArrowLeft':
				next = month + (rtl ? 1 : -1);
				break;
			case 'ArrowDown':
				next = month + columnCount;
				break;
			case 'ArrowUp':
				next = month - columnCount;
				break;
			case 'Home':
				next = event.ctrlKey || event.metaKey ? 0 : rowStart;
				break;
			case 'End':
				next = event.ctrlKey || event.metaKey ? 11 : Math.min(rowStart + columnCount - 1, 11);
				break;
			case 'PageUp':
			case 'PageDown': {
				// A page is a year, like the previous and the next triggers.
				event.preventDefault();
				calendar.setFocusVisible(true);
				const direction = event.key === 'PageUp' ? -1 : 1;
				if (isYearDisabled(calendar, year + direction)) return;
				moveYearTarget(calendar, year + direction);
				moveMonthTarget(calendar, nearestEnabled(year + direction, month, direction));
				return;
			}
			default:
				return;
		}
		event.preventDefault();
		calendar.setFocusVisible(true);
		// An arrow at the edge of the year stays where it is.
		if (next < 0 || next > 11 || isMonthDisabled(calendar, year, next)) return;
		if (next !== month) moveMonthTarget(calendar, next);
	}
</script>

{#if active}
	<div bind:this={element} class={className} data-calendar-months {...restProps}>
		<table role="grid" aria-label={label}>
			<tbody>
				{#each rows as row (row[0])}
					<tr>
						{#each row as month (month)}
							{@const year = calendar.navYear}
							{@const item = {
								year,
								month,
								label: formatMonthName(calendar.locale, month, monthStyle),
								longLabel: formatMonthHeading(createUtcDate(year, month, 1), calendar.locale),
								selected: isMonthSelected(calendar, year, month),
								// The month that the heading shows, in the year that the view shows.
								current: month === visibleMonth.getUTCMonth(),
								today: year === today.getUTCFullYear() && month === today.getUTCMonth(),
								disabled: isMonthDisabled(calendar, year, month)
							}}
							<CalendarViewCell
								kind="month"
								value={`${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}`}
								ariaLabel={item.longLabel}
								selected={item.selected}
								current={item.current}
								today={item.today}
								disabled={item.disabled}
								roving={month === calendar.navMonth}
								class={cellClass}
								onpick={() => pickMonth(calendar, month)}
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
