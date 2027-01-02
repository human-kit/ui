<script lang="ts">
	import { readable } from 'svelte/store';
	import { COLOR_PICKER_SWATCHES, localize } from '../../internal/localized-strings.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { focusWithModality } from '../../primitives/input-modality.js';
	import { colorsAreEqual, parseColor } from '../root/color.js';
	import { setColorPickerSwatchListContext, useColorPickerContext } from '../root/context.js';
	import type { ColorPickerSwatchListProps } from '../types.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';

	/**
	 * ColorPicker.SwatchList — a set of colors to choose from.
	 *
	 * The list is a `role="listbox"`, and each `ColorPicker.Swatch` in it is an option. The tab
	 * order holds one swatch, the arrows move between them, and `Enter` or the space bar takes
	 * the color. A press takes it at once.
	 */
	let {
		children,
		class: className = '',
		element = $bindable(),
		'aria-label': ariaLabel,
		...restProps
	}: ColorPickerSwatchListProps = $props();

	const ctx = useColorPickerContext('ColorPicker.SwatchList');
	const localeStore = getLocaleContext()?.locale ?? readable<string | undefined>(undefined);

	let listRef: HTMLDivElement | null = $state(null);
	let focusedIndex = $state<number | null>(null);

	type SwatchRegistration = { elementRef: () => HTMLElement | null; color: () => string };
	// Each swatch gets a number of its own. The order comes from the page (see `inOrder`).
	let registered = 0;
	// Not reactive: each swatch reads the tab stop as it mounts, and a palette would look through
	// all of its colors for each one. `version` tells of the changes one time for all of them.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const swatches = new Map<number, SwatchRegistration>();
	let version = $state(0);
	let announced = true;

	function announce() {
		if (!announced) return;
		announced = false;
		queueMicrotask(() => {
			announced = true;
			version += 1;
		});
	}

	const listId = $derived(ctx.getPartId('swatches'));
	const defaultLabel = $derived(localize($localeStore, COLOR_PICKER_SWATCHES));

	$effect(() => {
		element = listRef;
	});

	function isSelected(color: string): boolean {
		const parsed = parseColor(color);
		if (!parsed) return false;
		return colorsAreEqual(parsed, ctx.hasAlpha ? ctx.color : { ...ctx.color, a: parsed.a });
	}

	/** The swatches in the order of the page: a new one can come before the others. */
	function inOrder(): number[] {
		return [...swatches]
			.sort(([a, left], [b, right]) => {
				const node = left.elementRef();
				const other = right.elementRef();
				if (!node || !other) return a - b;
				return node.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
			})
			.map(([index]) => index);
	}

	const firstIndex = $derived.by(() => {
		void version;
		return inOrder()[0];
	});

	/** The swatch of the color, or the first one: the tab order holds one swatch. */
	const selectedIndex = $derived.by(() => {
		void version;
		for (const [index, swatch] of swatches) {
			if (isSelected(swatch.color())) return index;
		}
		return null;
	});

	function focusIndex(index: number) {
		const node = swatches.get(index)?.elementRef();
		if (!node) return;
		focusedIndex = index;
		focusWithModality(node, 'keyboard');
	}

	setColorPickerSwatchListContext({
		get listId() {
			return listId;
		},
		register(options) {
			const index = registered++;
			swatches.set(index, options);
			announce();
			return {
				index,
				unregister: () => {
					swatches.delete(index);
					announce();
				}
			};
		},
		isTabStop(index) {
			return index === (focusedIndex ?? selectedIndex ?? firstIndex);
		},
		moveFocus(from, step) {
			const indexes = inOrder();
			if (indexes.length === 0) return;
			if (step === 'first') {
				focusIndex(indexes[0]);
				return;
			}
			if (step === 'last') {
				focusIndex(indexes[indexes.length - 1]);
				return;
			}
			const at = indexes.indexOf(from);
			const next = Math.min(Math.max(at + step, 0), indexes.length - 1);
			focusIndex(indexes[next]);
		},
		select(color, event) {
			if (ctx.isDisabled || ctx.isReadOnly) return;
			if (!ctx.setText(color, { reason: 'swatch', event })) return;
			ctx.commit({ reason: 'swatch', event });
		},
		isSelected
	});

	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		const next = event.relatedTarget;
		if (next instanceof Node && event.currentTarget.contains(next)) return;
		// The tab order goes back to the swatch of the color when the focus leaves the list.
		focusedIndex = null;
	}
</script>

<div
	{...restProps}
	bind:this={listRef}
	id={listId}
	role="listbox"
	aria-label={ariaLabel ?? defaultLabel}
	aria-orientation="horizontal"
	aria-disabled={ctx.isDisabled || undefined}
	class={className}
	data-color-picker-swatch-list="true"
	data-disabled={ctx.isDisabled || undefined}
	data-readonly={ctx.isReadOnly || undefined}
	onfocusout={handleFocusOut}
>
	{@render children?.()}
</div>
