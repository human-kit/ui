<script module lang="ts">
	const todayLabelFormatterCache: Record<string, Intl.RelativeTimeFormat> = Object.create(null);

	function getTodayLabelFormatter(locale: string): Intl.RelativeTimeFormat {
		let formatter = todayLabelFormatterCache[locale];
		if (!formatter) {
			formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
			todayLabelFormatterCache[locale] = formatter;
		}
		return formatter;
	}

	function capitalizeLabel(label: string): string {
		return label.charAt(0).toLocaleUpperCase() + label.slice(1);
	}

	function formatTodayDateLabel(locale: string, dateLabel: string): string {
		return `${capitalizeLabel(getTodayLabelFormatter(locale).format(0, 'day'))}, ${dateLabel}`;
	}
</script>

<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useCalendarContext } from '../root/context.svelte.js';
	import { getCalendarMonthIndex } from '../grid/month-scope.js';
	import {
		formatCalendarDate,
		getGridFormat,
		getTodayUtcDate,
		parseCalendarDate
	} from '../root/date-utils.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { watchFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import { followPress } from '../../primitives/press.js';

	type CalendarBodyCellProps = Omit<HTMLAttributes<HTMLTableCellElement>, 'children'> & {
		date: string;
		children?: Snippet<[string]>;
	};

	let { date, children, class: className = '', ...restProps }: CalendarBodyCellProps = $props();

	const calendar = useCalendarContext();
	const monthIndex = getCalendarMonthIndex();

	const parsedDate = $derived(parseCalendarDate(date));
	// Only the part of the day: some locales add a word to it, as the `日` of Japanese.
	const dayLabel = $derived(
		parsedDate &&
			getGridFormat(calendar.locale, { day: 'numeric' })
				.formatToParts(parsedDate)
				.find((part) => part.type === 'day')?.value
	);
	// A disabled/readonly calendar must still SHOW its selection; only mutation
	// is blocked (the context re-checks disabled/readonly in selectDate).
	const isSelected = $derived(calendar.isSelected(date));
	const isRangeStart = $derived(calendar.isRangeStart(date));
	const isRangeEnd = $derived(calendar.isRangeEnd(date));
	const isInRange = $derived(calendar.isInRange(date));
	const isFocusVisible = $derived(calendar.focusVisible);
	let hasDomFocus = $state(false);
	const isVisuallyFocused = $derived(hasDomFocus && isFocusVisible);
	const isDisabled = $derived(calendar.isDateDisabled(date));
	const isUnavailable = $derived(calendar.isDateUnavailable(date));
	const isAriaDisabled = $derived(isDisabled || isUnavailable);
	const isOutsideMonth = $derived(calendar.isOutsideVisibleRange(date, monthIndex));
	// Outside days are excluded from roving focus: with showOutsideDays and
	// visibleMonths > 1 the same date renders in two grids, and both would
	// otherwise claim tabindex=0 / the focus request. The focused date's own
	// month is always visible (ensureVisible), so the inside-month cell exists.
	const isRovingFocusTarget = $derived(calendar.focusedValue === date && !isOutsideMonth);
	const showOutsideDays = $derived(calendar.showOutsideDays);
	const hidesOutsideDay = $derived(isOutsideMonth && !showOutsideDays);
	const isSelectionDisabled = $derived(isDisabled || hidesOutsideDay);
	const isFocusDisabled = $derived(calendar.isDisabled || hidesOutsideDay);
	const todayDate = formatCalendarDate(getTodayUtcDate());
	const isToday = $derived(date === todayDate);
	const ariaDateLabel = $derived(
		parsedDate ? getGridFormat(calendar.locale, { dateStyle: 'full' }).format(parsedDate) : date
	);
	const buttonAriaLabel = $derived(
		isToday ? formatTodayDateLabel(calendar.locale, ariaDateLabel) : ariaDateLabel
	);
	const isPressDisabled = $derived(
		isFocusDisabled || isSelectionDisabled || isUnavailable || calendar.isReadOnly
	);

	let buttonElement = $state<HTMLDivElement | undefined>(undefined);
	let isHovered = $state(false);
	let isPressed = $state(false);
	let pressedKey: 'Enter' | 'Space' | null = $state(null);

	function clearPressState() {
		isPressed = false;
		pressedKey = null;
	}

	$effect(() => {
		// `focusRequestVersion` is a one-shot event counter ($state number), not
		// derivable state: reading it here re-runs this effect on every request.
		const requestVersion = calendar.focusRequestVersion;
		if (!isRovingFocusTarget || isFocusDisabled) return;
		if (!buttonElement) return;
		// The context hands out each focus request at most once, so cells mounted
		// after the request was already handled (e.g. month navigation with the
		// mouse) do not steal focus on mount.
		if (!calendar.consumeFocusRequest(requestVersion)) return;
		if (document.activeElement === buttonElement) return;
		buttonElement.focus();
	});

	$effect(() => {
		if (!isFocusDisabled) return;
		isHovered = false;
		clearPressState();
		if (!buttonElement) return;
		if (document.activeElement !== buttonElement) return;
		buttonElement.blur();
	});

	function handleClick() {
		if (isFocusDisabled) return;
		if (document.activeElement !== buttonElement) {
			buttonElement?.focus();
		}
		// The month of an outside day shows now, and its cell there takes the focus.
		const isOutside = isOutsideMonth;
		calendar.setFocusedValue(date);
		if (!isSelectionDisabled) {
			calendar.selectDate(date);
		}
		if (isOutside) calendar.requestFocus();
	}

	function handleFocus() {
		if (isFocusDisabled) return;
		hasDomFocus = true;
		// The start of a press gives the focus to an outside day. Its month must not show before the
		// click: this cell would go away, and the click with it.
		if (!isOutsideMonth) calendar.setFocusedValue(date);
		calendar.setFocusVisible(shouldShowFocusVisible(buttonElement ?? null));
	}

	watchFocusVisible({
		isFocused: () => hasDomFocus,
		element: () => buttonElement ?? null,
		set: (visible) => calendar.setFocusVisible(visible)
	});

	function handleBlur() {
		hasDomFocus = false;
		isHovered = false;
		clearPressState();
		calendar.setFocusVisible(false);
	}

	function handlePointerdown(event: PointerEvent) {
		trackInteractionModality(event, buttonElement ?? null);
		calendar.setFocusVisible(false);
		if (isPressDisabled) {
			event.preventDefault();
			clearPressState();
			return;
		}
		if (event.button !== 0) return;
		isPressed = true;
		pressedKey = null;
		followPress(event, clearPressState);
	}

	function handleMousedown(event: MouseEvent) {
		trackInteractionModality(event, buttonElement ?? null);
		calendar.setFocusVisible(false);
		if (isPressDisabled) {
			event.preventDefault();
			clearPressState();
			return;
		}
		if (event.button !== 0) return;
		isPressed = true;
		pressedKey = null;
	}

	function handleMouseup(event: MouseEvent) {
		if (event.button !== 0) return;
		if (pressedKey === null) {
			clearPressState();
		}
	}

	// A pointer at rest is no hover after a key, also when the key puts another month under it. It
	// would keep the end of the range away from the day that the keyboard has reached.
	const hoverKey = {};

	function startHover() {
		isHovered = true;
		calendar.setHoveredValue(date);
	}

	function stopHover() {
		// Once: the next key must keep the end that this key gives to the range.
		if (!isHovered) return;
		isHovered = false;
		calendar.setHoveredValue(undefined);
	}

	// A tap also sends the mouse events, and no event tells that the finger is gone: the day would
	// keep its hover until the next tap.
	let isTouch = false;
	function handlePointerenter(event: PointerEvent) {
		isTouch = event.pointerType === 'touch';
	}

	function handleMouseenter(event: MouseEvent) {
		if (isTouch) return;
		if (isFocusDisabled) {
			isHovered = false;
			return;
		}
		const row = { key: hoverKey, start: startHover, stop: stopHover };
		if (enterHoverRow(event, row)) startHover();
	}

	onDestroy(() => leaveHoverRow(hoverKey));

	function handleMouseleave() {
		leaveHoverRow(hoverKey);
		isHovered = false;
		if (pressedKey === null) {
			clearPressState();
		}
		if (isFocusDisabled) return;
		calendar.setHoveredValue(undefined);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (isFocusDisabled) return;
		trackInteractionModality(event, buttonElement ?? null);

		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (key) {
			if (isPressDisabled) {
				event.preventDefault();
				clearPressState();
				return;
			}

			// A key that stays down picks one time. After `Enter` on a month, it is on a day that the
			// user did not choose.
			if (event.repeat) {
				event.preventDefault();
				return;
			}
			isPressed = true;
			pressedKey = key;
		}

		calendar.handleCellKeydown(event, date);
	}

	function handleKeyup(event: KeyboardEvent) {
		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (!key) return;
		trackInteractionModality(event, buttonElement ?? null);

		if (pressedKey === key) {
			clearPressState();
		}
	}
</script>

<td
	role={hidesOutsideDay ? 'presentation' : 'gridcell'}
	data-selected={isSelected || undefined}
	data-focused={hasDomFocus || undefined}
	data-focus-visible={isVisuallyFocused || undefined}
	data-hovered={isHovered || undefined}
	data-pressed={isPressed || undefined}
	data-disabled={isAriaDisabled || undefined}
	data-unavailable={isUnavailable || undefined}
	data-outside-month={isOutsideMonth || undefined}
	data-range-start={isRangeStart || undefined}
	data-range-end={isRangeEnd || undefined}
	data-in-range={isInRange || undefined}
	data-today={isToday || undefined}
	data-date={hidesOutsideDay ? undefined : date}
	aria-selected={hidesOutsideDay ? undefined : isSelected}
	aria-disabled={hidesOutsideDay ? undefined : isAriaDisabled || undefined}
	aria-current={!hidesOutsideDay && isToday ? 'date' : undefined}
	{...restProps}
>
	{#if hidesOutsideDay}
		<div
			class={className}
			role="presentation"
			data-disabled={true}
			data-outside-month={true}
			aria-hidden="true"
		></div>
	{:else}
		<div
			bind:this={buttonElement}
			class={className}
			role="button"
			tabindex={isFocusDisabled ? -1 : isRovingFocusTarget ? 0 : -1}
			data-selected={isSelected || undefined}
			data-focused={hasDomFocus || undefined}
			data-focus-visible={isVisuallyFocused || undefined}
			data-hovered={isHovered || undefined}
			data-pressed={isPressed || undefined}
			data-disabled={isAriaDisabled || hidesOutsideDay || undefined}
			data-unavailable={isUnavailable || undefined}
			data-outside-month={isOutsideMonth || undefined}
			data-range-start={isRangeStart || undefined}
			data-range-end={isRangeEnd || undefined}
			data-in-range={isInRange || undefined}
			data-today={isToday || undefined}
			data-date={date}
			aria-disabled={isAriaDisabled || hidesOutsideDay || undefined}
			aria-current={isToday ? 'date' : undefined}
			aria-label={buttonAriaLabel}
			style={isVisuallyFocused ? undefined : 'outline: none;'}
			onpointerdown={handlePointerdown}
			onmousedown={handleMousedown}
			onmouseup={handleMouseup}
			onpointerenter={handlePointerenter}
			onmouseenter={handleMouseenter}
			onmouseleave={handleMouseleave}
			onclick={handleClick}
			onfocus={handleFocus}
			onblur={handleBlur}
			onkeydown={handleKeydown}
			onkeyup={handleKeyup}
		>
			{#if children}
				{@render children(date)}
			{:else}
				{dayLabel}
			{/if}
		</div>
	{/if}
</td>
