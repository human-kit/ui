<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { LateProps } from '../../primitives/late-props.js';
	import type { ToggleGroupRootProps } from '../types.js';
	import { createToggleGroupContext, setToggleGroupContext } from './context.svelte.js';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { isRtl } from '../../internal/rtl.js';

	type ToggleGroupKeyboardEvent = KeyboardEvent & {
		currentTarget: EventTarget & HTMLDivElement;
	};
	type ToggleGroupMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLDivElement;
	};

	const generatedId = $props.id();

	let {
		id,
		value = $bindable(),
		defaultValue,
		onChange,
		// No defaults: a default makes Svelte wrap the prop in a signal of its own. The context
		// applies them.
		selectionMode,
		disabled: disabledProp,
		orientation,
		disallowEmptySelection,
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		context = $bindable(),
		onkeydown: onKeyDownExternal,
		onmousedown: onMouseDownExternal,
		// Named rather than left in `restProps`: a group always has a name, and without anything
		// left to spread the root renders from the faster copy below.
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		...restProps
	}: ToggleGroupRootProps = $props();

	const instanceId = untrack(() => id) ?? generatedId;

	const toggleGroup = setToggleGroupContext(
		createToggleGroupContext({
			// `value` seeds the initial selection whenever it is supplied, bound or not.
			initialValue: untrack(() => value) ?? untrack(() => defaultValue),
			selectionMode: (() => selectionMode)(),
			isDisabled: (() => disabledProp)(),
			orientation: (() => orientation)(),
			disallowEmptySelection: (() => disallowEmptySelection)(),
			onValueChange: (nextValue) => {
				// One path for both usages: with `bind:value` this reaches the parent, and
				// without a binding the write stays local, so nothing here has to know
				// which one the caller chose.
				value = nextValue;
				onChange?.(nextValue);
			}
		})
	);

	context = toggleGroup;

	// One effect for the four setters, which do nothing when the value is the same, and for the
	// live window of the group: an effect each cost five effects per group.
	//
	// The live window is the time in which a toggle disappearing is a real change rather than the
	// group itself coming or going. `$effect.pre` because Svelte destroys an effect's children
	// before running that effect's own teardown, so an `onDestroy` here would fire *after* every
	// toggle had already unregistered: this one is created while the script runs, before the
	// children exist, so it is first in destroy order and its cleanup lands ahead of theirs. On
	// the server it never runs, which is right too — there the toggles unregister as the markup
	// closes and nobody is listening any more. A change of a prop closes and opens the window
	// again around the setters, with no unregistration in between.
	//
	// The setters run untracked: what they read of the group's own state must not make the
	// effect run again.
	$effect.pre(() => {
		const nextSelectionMode = selectionMode ?? 'single';
		const nextDisabled = disabledProp ?? false;
		const nextOrientation = orientation ?? 'horizontal';
		const nextDisallowEmptySelection = disallowEmptySelection ?? false;
		untrack(() => {
			toggleGroup.setSelectionMode(nextSelectionMode);
			toggleGroup.setDisabled(nextDisabled);
			toggleGroup.setOrientation(nextOrientation);
			toggleGroup.setDisallowEmptySelection(nextDisallowEmptySelection);
			toggleGroup.setLive(true);
		});
		return () => toggleGroup.setLive(false);
	});

	// A parent that supplies `value` drives the selection, bound or not. Latched at init,
	// not reactive — re-checking `value !== undefined` would switch this on the moment our
	// own write-back defines it, and a `defaultValue`-only group would start following the
	// echo of its own changes.
	const adoptsValueProp = untrack(() => value !== undefined);

	if (adoptsValueProp) {
		$effect(() => {
			toggleGroup.setSelectedValues(value);
		});
	}

	// An action rather than `bind:this` and an effect: one effect instead of three.
	function setup(node: HTMLDivElement) {
		element = node;
		return {
			destroy() {
				element = null;
			}
		};
	}

	// Read once: a snippet prop rendered from a constant is a plain call, where a prop is a block
	// with its own effects and maps on every group.
	const content = untrack(() => children);

	// Two copies of the root: with the spread of `restProps`, and without it when nothing is left
	// to spread. Which copy is chosen at mount; an attribute whose name appears later (a parent
	// spread that gains a key) reaches the plain copy through `late`, without a block to
	// switch copies. The server always renders the spread.
	const render = untrack(() => browser && Reflect.ownKeys(restProps).length === 0)
		? groupPlain
		: groupWithSpread;
	const late = new LateProps(() => element, () => restProps, new Set());

	function getCurrentValue() {
		return toggleGroup.focusedValue ?? toggleGroup.getFirstEnabledValue();
	}

	function moveFocus(value: ReturnType<typeof toggleGroup.getFirstEnabledValue>) {
		if (value === null) return;
		toggleGroup.setFocusVisible(true);
		toggleGroup.focusValue(value);
	}

	function getEventToggleTarget(event: KeyboardEvent | MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return target;
		return target.closest('[data-toggle-root="true"]') ?? target;
	}

	function handleKeyDown(event: ToggleGroupKeyboardEvent) {
		onKeyDownExternal?.(event);
		if (event.defaultPrevented) return;

		const toggleTarget = getEventToggleTarget(event);
		if (!toggleGroup.isRegisteredElement(toggleTarget)) return;

		trackInteractionModality(event, toggleTarget as HTMLElement | null);

		if (toggleGroup.isDisabled) return;

		const currentValue = getCurrentValue();
		// In horizontal orientation the arrows are physical: under RTL the
		// visual "next" toggle is the previous one in DOM order (APG).
		const horizontal = toggleGroup.orientation === 'horizontal';
		const rtl = horizontal && isRtl(event.currentTarget);
		const nextKeys = horizontal ? [rtl ? 'ArrowLeft' : 'ArrowRight'] : ['ArrowDown'];
		const previousKeys = horizontal ? [rtl ? 'ArrowRight' : 'ArrowLeft'] : ['ArrowUp'];

		if (nextKeys.includes(event.key)) {
			event.preventDefault();
			moveFocus(toggleGroup.getNextEnabledValue(currentValue, 1));
			return;
		}

		if (previousKeys.includes(event.key)) {
			event.preventDefault();
			moveFocus(toggleGroup.getNextEnabledValue(currentValue, -1));
			return;
		}

		if (event.key === 'Home') {
			event.preventDefault();
			moveFocus(toggleGroup.getFirstEnabledValue());
			return;
		}

		if (event.key === 'End') {
			event.preventDefault();
			moveFocus(toggleGroup.getLastEnabledValue());
		}
	}

	function handleMouseDown(event: ToggleGroupMouseEvent) {
		const toggleTarget = getEventToggleTarget(event);
		trackInteractionModality(event, toggleTarget as HTMLElement | null);
		toggleGroup.setFocusVisible(false);
		onMouseDownExternal?.(event);
	}
</script>

{#snippet groupWithSpread()}
	<div
		{...restProps}
		use:setup
		id={instanceId}
		role="group"
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		class={className || undefined}
		data-toggle-group-root="true"
		data-orientation={toggleGroup.orientation}
		data-disabled={toggleGroup.isDisabled || undefined}
		data-multiple={toggleGroup.selectionMode === 'multiple' || undefined}
		onkeydown={handleKeyDown}
		onmousedown={handleMouseDown}
	>
		{@render content?.()}
	</div>
{/snippet}

{#snippet groupPlain()}
	<!-- The group moves the focus between its toggles with the arrow keys (APG toolbar pattern). -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		use:setup
		data-late-props={late.track}
		id={instanceId}
		role="group"
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		class={className || undefined}
		data-toggle-group-root="true"
		data-orientation={toggleGroup.orientation}
		data-disabled={toggleGroup.isDisabled || undefined}
		data-multiple={toggleGroup.selectionMode === 'multiple' || undefined}
		onkeydown={handleKeyDown}
		onmousedown={handleMouseDown}
	>
		{@render content?.()}
	</div>
{/snippet}

{@render render()}
