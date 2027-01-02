<script lang="ts">
	import { followRtl } from '../../internal/rtl.js';
	import { focusAtSide } from '../../internal/segment-direction.svelte.js';
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { SWIPE_IGNORE_ATTRIBUTE } from '../../primitives/swipe-gesture.js';
	import {
		CLOCK_DAY_PERIOD,
		CLOCK_WHEEL_PICKER,
		localize
	} from '../../internal/localized-strings.js';
	import { visuallyHiddenStyle } from '../../primitives/visually-hidden.js';
	import { useClockContext, type ClockEditableSegmentType } from '../root/context.js';
	import TimePickerWheelItem from '../wheel-item/clock-wheel-item.svelte';
	import { useWheelScroll, type WheelScrollBehavior } from '../hooks/use-wheel-scroll.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';

	type TimePickerWheelOption = {
		value: string;
		label: string;
		disabled: boolean;
	};

	type TimePickerWheelColumnProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		| 'children'
		| 'class'
		| 'role'
		| 'tabindex'
		| 'aria-label'
		| 'onkeydown'
		| 'onfocusin'
		| 'onfocusout'
		| 'onmousedown'
		| 'onclick'
	> & {
		type: ClockEditableSegmentType;
		/** It receives the option, and a boolean that is true for the selected value of the column. */
		children?: Snippet<[TimePickerWheelOption, boolean]>;
		class?: string;
		'aria-label'?: string;
	};

	let {
		type,
		children,
		class: className = '',
		'aria-label': ariaLabel,
		...restProps
	}: TimePickerWheelColumnProps = $props();

	function hasExplicitHeightClass(value: string): boolean {
		return /(^|\s)(?:[\w-]+:)*(?:h-|min-h-|max-h-|size-)/.test(value);
	}

	const resolvedClassName = $derived.by(() => {
		const trimmed = className.trim();
		if (hasExplicitHeightClass(trimmed)) return trimmed;
		return trimmed.length > 0 ? `${trimmed} h-55` : 'h-55';
	});

	const clock = useClockContext();
	const options = $derived.by(() => clock.getWheelOptions(type));
	const selectedValue = $derived(clock.getSelectedWheelValue(type));
	const label = $derived(
		ariaLabel ??
			(type === 'dayPeriod'
				? localize(clock.locale, CLOCK_DAY_PERIOD)
				: clock.getSegmentLabel(type))
	);
	const wheelRoleDescription = $derived(localize(clock.locale, CLOCK_WHEEL_PICKER));

	let wheelRef: HTMLElement | null = null;
	let wheelApi: ReturnType<typeof useWheelScroll> | null = null;
	let resizeObserver: ResizeObserver | null = null;
	let resizeFrameId: number | null = null;
	let itemHeight = $state(0);
	let spacerHeight = $state(0);
	// The wheel and its spacers at the last measurement.
	let lastWheelHeight: number | undefined;
	let lastSpacerHeight = 0;
	// Before the measurement, half of the wheel: the items of the server make up for the difference
	// (see `ClockWheelItem`).
	const spacerStyle = $derived(`height:${itemHeight > 0 ? `${spacerHeight}px` : '50%'}`);
	let focusWithin = $state(false);
	let focusVisible = $state(false);
	let lastCenteredIndex = -1;
	let didAlignForCurrentOpen = false;
	let lastOpenOptionsSignature = '';

	function getWheelItemElements(): HTMLElement[] {
		const taggedItems = Array.from(
			wheelRef?.querySelectorAll<HTMLElement>('[data-wheel-item]') ?? []
		);
		if (taggedItems.length > 0) return taggedItems;
		if (!wheelRef) return [];
		return Array.from(wheelRef.children).filter((child): child is HTMLElement => {
			if (!(child instanceof HTMLElement)) return false;
			if (child.matches('[data-wheel-spacer], [data-wheel-highlight], [role="status"], .sr-only')) {
				return false;
			}
			return true;
		});
	}

	const enabledOptionIndexes = $derived.by(() => {
		const indexes: number[] = [];
		for (let index = 0; index < options.length; index += 1) {
			if (!options[index].disabled) {
				indexes.push(index);
			}
		}
		return indexes;
	});

	const selectedIndex = $derived.by(() => {
		if (selectedValue === null) return -1;
		return options.findIndex((option) => option.value === selectedValue);
	});

	// The place of the wheel while its segment is empty. -1: no placeholder, or there is a value.
	const placeholderIndex = $derived.by(() => {
		if (selectedValue !== null) return -1;
		const placeholder = clock.getPlaceholderWheelValue(type);
		return placeholder === null
			? -1
			: options.findIndex((option) => option.value === placeholder && !option.disabled);
	});

	const selectedOption = $derived.by(() => {
		if (selectedIndex < 0) return null;
		return options[selectedIndex] ?? null;
	});

	const minValue = $derived.by(() => {
		const firstEnabledIndex = enabledOptionIndexes[0];
		if (firstEnabledIndex === undefined) return undefined;
		return getAriaValueNow(options[firstEnabledIndex]?.value ?? null);
	});

	const maxValue = $derived.by(() => {
		const lastEnabledIndex = enabledOptionIndexes[enabledOptionIndexes.length - 1];
		if (lastEnabledIndex === undefined) return undefined;
		return getAriaValueNow(options[lastEnabledIndex]?.value ?? null);
	});

	const valueNow = $derived.by(() => getAriaValueNow(selectedOption?.value ?? null));
	const valueText = $derived.by(() => selectedOption?.label ?? undefined);

	function getAriaValueNow(value: string | null): number | undefined {
		if (!value) return undefined;
		if (type === 'dayPeriod') {
			const normalized = value.toUpperCase();
			return normalized === 'PM' ? 1 : 0;
		}
		const numeric = Number(value);
		if (!Number.isFinite(numeric)) return undefined;
		return numeric;
	}

	function syncMeasurements() {
		if (!wheelRef) return;
		const firstItem = getWheelItemElements()[0] ?? null;
		if (!firstItem) return;

		const nextItemHeight = firstItem.offsetHeight;
		if (nextItemHeight <= 0) return;
		itemHeight = nextItemHeight;

		// With no limit on its height, the wheel is as high as its content, and the spacers are part of
		// that content. Half of the wheel for each spacer then makes the wheel grow in each frame. A
		// wheel whose content fits, and that grew only by its spacers, has no limit: they stay.
		const { clientHeight, scrollHeight } = wheelRef;
		const grew = clientHeight - (lastWheelHeight ?? clientHeight);
		// The effect that mounts the wheel calls this, and a new spacer must not mount it again.
		const spacer = untrack(() => spacerHeight);
		const isContentHigh =
			scrollHeight <= clientHeight && Math.abs(grew - 2 * (spacer - lastSpacerHeight)) <= 1;
		lastWheelHeight = clientHeight;
		lastSpacerHeight = spacer;
		if (isContentHigh) return;
		spacerHeight = Math.max(0, Math.floor((clientHeight - nextItemHeight) / 2));
	}

	function mountWheelApi() {
		if (!wheelRef) return;
		wheelApi?.destroy();
		wheelApi = useWheelScroll(wheelRef, handleSnapToIndex);
	}

	function destroyWheelApi() {
		wheelApi?.destroy();
		wheelApi = null;
	}

	function findClosestEnabledIndex(fromIndex: number, direction: 1 | -1): number {
		if (enabledOptionIndexes.length === 0) return -1;

		for (
			let index = Math.min(options.length - 1, Math.max(0, fromIndex));
			index >= 0 && index < options.length;
			index += direction
		) {
			if (!options[index]?.disabled) {
				return index;
			}
		}

		for (
			let index = Math.min(options.length - 1, Math.max(0, fromIndex));
			index >= 0 && index < options.length;
			index += direction * -1
		) {
			if (!options[index]?.disabled) {
				return index;
			}
		}

		return -1;
	}

	function handleSnapToIndex(nextIndex: number): number | null {
		if (clock.isDisabled) {
			// While disabled the wheel must not adopt a new position: re-snap to
			// the currently selected item so a scroll attempt can't leave the UI
			// visually desynced from the (guarded) value.
			if (selectedIndex >= 0) return selectedIndex;
			if (lastCenteredIndex >= 0) return lastCenteredIndex;
			return -1;
		}
		if (nextIndex < 0 || nextIndex >= options.length) return null;
		const option = options[nextIndex];
		if (!option) return null;

		const direction: 1 | -1 = lastCenteredIndex >= 0 && nextIndex < lastCenteredIndex ? -1 : 1;

		if (option.disabled) {
			const fallbackIndex = findClosestEnabledIndex(nextIndex, direction);
			if (fallbackIndex >= 0 && fallbackIndex !== nextIndex) {
				lastCenteredIndex = fallbackIndex;
				// The wheel re-centres on the fallback, so the value has to follow it.
				// Leaving it behind desynced the column from the committed time: the
				// item under the axis read `16` while the value stayed on `15`.
				const fallbackOption = options[fallbackIndex];
				if (fallbackOption && selectedValue !== fallbackOption.value) {
					clock.selectWheelValue(type, fallbackOption.value);
				}
				return fallbackIndex;
			}
			return null;
		}

		lastCenteredIndex = nextIndex;

		// A wheel that rests on the placeholder did not change, so there is still no value.
		if (nextIndex === placeholderIndex) return nextIndex;

		if (selectedValue !== option.value) {
			clock.selectWheelValue(type, option.value);
		}

		return nextIndex;
	}

	function scrollToSelected(behavior: 'smooth' | 'instant') {
		if (!wheelApi) return;
		if (options.length === 0) return;

		const nextIndex =
			selectedIndex >= 0
				? selectedIndex
				: placeholderIndex >= 0
					? placeholderIndex
					: (enabledOptionIndexes[0] ?? 0);

		if (nextIndex < 0) return;
		lastCenteredIndex = nextIndex;
		wheelApi.scrollToIndex(nextIndex, behavior);
	}

	function syncFocusWithin(currentTarget: HTMLElement) {
		focusWithin =
			!!document.activeElement &&
			(currentTarget === document.activeElement || currentTarget.contains(document.activeElement));
		if (!focusWithin) {
			focusVisible = false;
		}
	}

	// In a right-to-left page the numbers keep their order from left to right, and the day period
	// goes to their left.
	// A derived reads the element before it is in the page, where it has no direction.
	// eslint-disable-next-line svelte/prefer-writable-derived
	let order = $state('');
	$effect(() => {
		order = followRtl(wheelRef)
			? `order:-${['dayPeriod', 'hour', 'minute', 'second'].indexOf(type)};`
			: '';
	});

	function moveBy(step: number, behavior: WheelScrollBehavior = 'smooth') {
		if (options.length === 0) return;
		// Use lastCenteredIndex so rapid key-repeat steps correctly
		// instead of re-anchoring to the (potentially stale) reactive value.
		const anchor =
			lastCenteredIndex >= 0
				? lastCenteredIndex
				: selectedIndex >= 0
					? selectedIndex
					: (enabledOptionIndexes[0] ?? 0);
		const target = findClosestEnabledIndex(anchor + step, step < 0 ? -1 : 1);
		if (target < 0) return;
		lastCenteredIndex = target;

		// Immediately update value so the UI reacts without waiting for scrollend.
		const option = options[target];
		if (option && !option.disabled && selectedValue !== option.value) {
			clock.selectWheelValue(type, option.value);
		}

		wheelApi?.scrollToIndex(target, behavior);
	}

	function moveToBoundary(boundary: 'start' | 'end', behavior: WheelScrollBehavior = 'smooth') {
		if (enabledOptionIndexes.length === 0) return;
		const target =
			boundary === 'start'
				? enabledOptionIndexes[0]
				: enabledOptionIndexes[enabledOptionIndexes.length - 1];
		lastCenteredIndex = target;

		const option = options[target];
		if (option && !option.disabled && selectedValue !== option.value) {
			clock.selectWheelValue(type, option.value);
		}

		wheelApi?.scrollToIndex(target, behavior);
	}

	function handleFocusIn(event: FocusEvent) {
		focusWithin = true;
		focusVisible = shouldShowFocusVisible(event.target as HTMLElement | null);
	}

	function handleFocusOut(event: FocusEvent) {
		const currentTarget = event.currentTarget as HTMLElement;
		queueMicrotask(() => syncFocusWithin(currentTarget));
	}

	function handleMouseDown(event: MouseEvent) {
		trackInteractionModality(event, event.target as HTMLElement | null);
		focusVisible = false;
	}

	function handleClick(event: MouseEvent) {
		if (clock.isDisabled) return;
		// Default wheel items already handled this click (they call
		// onRequestCenter and mark the event via preventDefault): skip the
		// container fallback so a single click centers only once.
		if (event.defaultPrevented) return;
		const target = event.target as Node | null;
		if (!target) return;
		const items = getWheelItemElements();
		const index = items.findIndex((item) => item === target || item.contains(target));
		if (index >= 0) {
			handleCenterRequest(index);
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (clock.isDisabled) return;
		// `Alt` or `Command` and an arrow go back in the history of the browser.
		if ((event.altKey || event.metaKey) && event.key.startsWith('Arrow')) return;
		trackInteractionModality(event, event.target as HTMLElement | null);
		if (focusWithin) {
			focusVisible = true;
		}

		// When a key is held down (repeat), use instant scrolling so the column
		// flies through items instead of queuing up slow smooth-scroll animations.
		const kb: WheelScrollBehavior = event.repeat ? 'instant' : 'smooth';

		if (event.key === 'ArrowDown') {
			event.preventDefault();
			moveBy(1, kb);
			return;
		}

		if (event.key === 'ArrowUp') {
			event.preventDefault();
			moveBy(-1, kb);
			return;
		}

		if (event.key === 'PageDown') {
			event.preventDefault();
			moveBy(type === 'dayPeriod' ? 1 : 5, kb);
			return;
		}

		if (event.key === 'PageUp') {
			event.preventDefault();
			moveBy(type === 'dayPeriod' ? -1 : -5, kb);
			return;
		}

		if (event.key === 'Home') {
			event.preventDefault();
			moveToBoundary('start', kb);
			return;
		}

		if (event.key === 'End') {
			event.preventDefault();
			moveToBoundary('end', kb);
			return;
		}

		if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			event.preventDefault();
			focusAtSide(
				event,
				wheelRef?.closest('[data-clock]')?.querySelectorAll<HTMLElement>('[role="spinbutton"]') ??
					[]
			);
		}
	}

	function handleCenterRequest(index: number) {
		if (clock.isDisabled) return;
		if (index < 0 || index >= options.length) return;
		const option = options[index];
		if (!option || option.disabled) return;

		lastCenteredIndex = index;

		if (selectedValue !== option.value) {
			clock.selectWheelValue(type, option.value);
		}

		wheelApi?.scrollToIndex(index, 'smooth');
	}

	$effect(() => {
		if (!wheelRef) return;

		mountWheelApi();
		syncMeasurements();

		resizeObserver?.disconnect();
		resizeObserver = new ResizeObserver(() => {
			if (resizeFrameId !== null) {
				cancelAnimationFrame(resizeFrameId);
			}
			resizeFrameId = requestAnimationFrame(() => {
				resizeFrameId = null;
				syncMeasurements();
			});
		});
		resizeObserver.observe(wheelRef);

		return () => {
			if (resizeFrameId !== null) {
				cancelAnimationFrame(resizeFrameId);
				resizeFrameId = null;
			}
			resizeObserver?.disconnect();
			resizeObserver = null;
			destroyWheelApi();
		};
	});

	$effect(() => {
		if (!clock.open || !wheelApi) return;
		const index = selectedIndex >= 0 ? selectedIndex : placeholderIndex;
		if (index < 0) return;
		if (index === lastCenteredIndex) return;
		lastCenteredIndex = index;
		wheelApi.scrollToIndex(index, 'instant');
	});

	$effect(() => {
		const optionsSignature = options
			.map((option) => `${option.value}:${option.disabled ? 1 : 0}`)
			.join('|');
		const nextSignature = `${clock.open ? 1 : 0}::${optionsSignature}`;
		if (lastOpenOptionsSignature !== nextSignature) {
			lastOpenOptionsSignature = nextSignature;
			didAlignForCurrentOpen = false;
		}
	});

	$effect(() => {
		if (!wheelRef || !wheelApi) return;
		if (!clock.open) {
			didAlignForCurrentOpen = false;
			return;
		}
		if (didAlignForCurrentOpen) return;
		if (options.length === 0) return;
		// Guard: wait until syncMeasurements() has run (itemHeight > 0).
		// itemHeight is $state, so the effect will re-run once it's set.
		if (itemHeight <= 0) return;

		didAlignForCurrentOpen = true;

		// Defer to rAF so the DOM has been painted with the correct spacer
		// heights.  Without this, offsetTop calculations are wrong because
		// Svelte batches state→DOM updates and the spacers still have the
		// stale height when effects run synchronously.
		const rafId = requestAnimationFrame(() => {
			syncMeasurements();
			scrollToSelected('instant');
		});

		return () => cancelAnimationFrame(rafId);
	});
</script>

<!-- The wheel owns its drag, so a sheet around it does not close when the wheel is at its end. -->
<div
	bind:this={wheelRef}
	role="spinbutton"
	tabindex={clock.isDisabled ? -1 : 0}
	aria-label={label}
	aria-valuemin={minValue}
	aria-valuemax={maxValue}
	aria-valuenow={valueNow}
	aria-valuetext={valueText}
	aria-roledescription={wheelRoleDescription}
	aria-disabled={clock.isDisabled || undefined}
	{...{ [SWIPE_IGNORE_ATTRIBUTE]: '' }}
	data-focus-within={focusWithin || undefined}
	data-focus-visible={focusVisible || undefined}
	class={resolvedClassName}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onmousedown={handleMouseDown}
	onclick={handleClick}
	onkeydown={handleKeydown}
	{...restProps}
	style={order +
		(restProps.style ??
			'overflow-y:auto;overscroll-behavior-y:contain;position:relative;-webkit-overflow-scrolling:touch')}
>
	<div data-wheel-spacer="top" style={spacerStyle}></div>
	<!--
		Visually-hidden live region using the shared inline style so the headless library
		does not depend on an external `sr-only` utility class (e.g. Tailwind).
		Kept in addition to aria-valuetext: valuetext changes are only announced
		while the spinbutton has DOM focus, whereas this also covers pointer and
		touch scrolling without focus.
	-->
	<span role="status" aria-live="polite" style={visuallyHiddenStyle}>{valueText}</span>
	{#each options as option, index (option.value)}
		{#if children}
			{@render children(option, selectedValue === option.value)}
		{:else}
			<TimePickerWheelItem
				{type}
				{option}
				selected={selectedValue === option.value}
				onRequestCenter={() => handleCenterRequest(index)}
				id={`${clock.id}-wheel-${type}-${option.value}`}
			/>
		{/if}
	{/each}
	<div data-wheel-spacer="bottom" style={spacerStyle}></div>
	<div
		data-wheel-highlight
		style={`position:absolute;top:50%;transform:translateY(-50%);height:${Math.max(itemHeight, 1)}px;width:100%;pointer-events:none`}
	></div>
</div>
