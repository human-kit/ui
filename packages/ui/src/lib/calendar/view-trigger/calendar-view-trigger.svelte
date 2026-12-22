<script lang="ts" module>
	import type { CalendarView } from '../root/context.svelte.js';

	export type CalendarViewTriggerState = {
		/** The text of the trigger: the month and the year, the year, or the name of the choice. */
		label: string;
		/** The view that the calendar shows now. */
		view: CalendarView;
		/** True when the trigger shows the view that it opens. */
		open: boolean;
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import {
		CALENDAR_BACK_TO_DAYS,
		CALENDAR_SELECT_MONTH,
		CALENDAR_SELECT_YEAR,
		localize
	} from '../../internal/localized-strings.js';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { formatMonthName, formatYear } from '../root/view-utils.js';

	type CalendarViewTriggerProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-disabled'
	> & {
		/**
		 * What the trigger shows and opens. Without it the trigger is the whole heading: it shows the
		 * month and the year, and it opens the year view. `'month'` shows the name of the month and opens
		 * the month view of the same year. `'year'` shows the year and opens the year view.
		 */
		target?: 'month' | 'year';
		class?: string;
		/** The content of the trigger. The default content is the text of the trigger. */
		children?: Snippet<[CalendarViewTriggerState]>;
	};

	let {
		target,
		children,
		class: className = '',
		onclick,
		...restProps
	}: CalendarViewTriggerProps = $props();

	const calendar = useCalendarContext();
	const view = $derived(calendar.view);
	// The view that this trigger opens, and so the view that it shows as open.
	const opens = $derived<CalendarView>(target === 'month' ? 'months' : 'years');
	const open = $derived(view === opens || (target === undefined && view === 'months'));
	const label = $derived.by(() => {
		const start = calendar.months[0].monthStart;
		if (target === 'month') return formatMonthName(calendar.locale, start.getUTCMonth());
		if (target === 'year') {
			return formatYear(
				calendar.locale,
				view === 'months' ? calendar.navYear : start.getUTCFullYear()
			);
		}
		if (view === 'months') return formatYear(calendar.locale, calendar.navYear);
		if (view === 'years') return localize(calendar.locale, CALENDAR_SELECT_YEAR);
		return calendar.headingLabel;
	});
	// The name that a screen reader says: the text, then what a press does.
	const defaultAriaLabel = $derived.by(() => {
		const action =
			view === opens
				? CALENDAR_BACK_TO_DAYS
				: target === 'month'
					? CALENDAR_SELECT_MONTH
					: CALENDAR_SELECT_YEAR;
		return `${label}, ${localize(calendar.locale, action)}`;
	});

	function handleClick(event: MouseEvent) {
		onclick?.(event as MouseEvent & { currentTarget: EventTarget & HTMLButtonElement });
		if (event.defaultPrevented || calendar.isDisabled) return;
		if (target === undefined) {
			// The whole heading goes one level up: from the months to the years, from the years to the days.
			calendar.setView(view === 'years' ? 'days' : 'years');
		} else if (view === opens) {
			calendar.setView('days');
		} else {
			// The month trigger always shows the months of the visible year.
			calendar.setView(opens, target === 'month');
		}
	}
</script>

<ButtonRoot
	type="button"
	class={className}
	aria-label={defaultAriaLabel}
	aria-haspopup="grid"
	aria-expanded={open}
	data-view={view === 'days' ? undefined : view}
	data-open={open || undefined}
	data-calendar-view-trigger={target ?? 'heading'}
	disabled={calendar.isDisabled}
	onclick={handleClick}
	{...restProps}
>
	{#if children}
		{@render children({ label, view, open })}
	{:else}
		{label}
	{/if}
</ButtonRoot>
