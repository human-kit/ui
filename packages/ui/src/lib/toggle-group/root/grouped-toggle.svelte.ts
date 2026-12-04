import { onDestroy, untrack } from 'svelte';
import {
	DISABLED,
	FOCUSED,
	FOCUS_VISIBLE,
	HOVERED,
	PRESSED,
	SELECTED,
	TABBABLE,
	ToggleState,
	type ToggleProps
} from '../../toggle/root/toggle-state.svelte.js';
import type { ToggleGroupContext, ToggleGroupValue } from './context.svelte.js';

/**
 * A toggle inside a group: the group holds its selection, focus and tab stop. Only a group
 * makes one (see `setToggleGroupContext`), so a toggle on its own does not load this.
 */
class GroupedToggleState extends ToggleState {
	declare group: ToggleGroupContext;

	constructor(
		group: ToggleGroupContext,
		props: ToggleProps,
		generatedId: string,
		selected: (next?: boolean) => boolean | undefined,
		bind: (element: HTMLButtonElement | null) => void
	) {
		super(props, generatedId, selected, bind);
		this.group = group;
	}

	connect(element: Element | null) {
		super.connect(element);
		// The group reads its DOM order from the elements.
		if (element) untrack(() => this.register());
	}

	/** Registers the toggle with its group, with its current value, state and element. */
	register() {
		const value = this.props.value;
		if (value === undefined) {
			throw new Error('Toggle.Root must provide a `value` when used inside `ToggleGroup.Root`.');
		}
		this.group.registerToggle(value, {
			isDisabled: Boolean(this.props.disabled),
			element: this.element,
			owner: this
		});
	}

	get view(): number {
		const group = this.group;
		const value = this.props.value;
		if (value === undefined) return super.view;
		return (
			(group.isSelected(value) ? SELECTED : 0) |
			(group.isToggleDisabled(value) ? DISABLED : 0) |
			(group.isFocused(value) ? FOCUSED : 0) |
			(group.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
			(group.getTabIndex(value) === 0 ? TABBABLE : 0) |
			(this.flags & (HOVERED | PRESSED))
		);
	}

	tabIndexFor(view: number): number | null | undefined {
		if (this.props.value === undefined) return super.tabIndexFor(view);
		return view & TABBABLE ? 0 : -1;
	}

	setFocusVisible(visible: boolean) {
		if (this.props.value === undefined) super.setFocusVisible(visible);
		else this.group.setFocusVisible(visible);
	}

	focusChanged(focused: boolean) {
		const value = this.props.value;
		if (value === undefined) return;
		if (focused) {
			this.group.setFocusedValue(value);
		} else if (this.group.isFocused(value)) {
			this.group.setFocusedValue(null);
			this.group.setFocusVisible(false);
		}
	}

	setSelected() {
		if (this.view & DISABLED) return;
		const value = this.props.value;
		if (value === undefined) return;
		const nextGroupedSelected = this.group.toggleValue(value);
		if (nextGroupedSelected !== null) this.props.onChange?.(nextGroupedSelected);
	}
}

/**
 * Makes the state of a toggle in `group`, and registers it. Called while the toggle component
 * initializes: it adds the effect that registers the toggle again when its value or disabled
 * state changes, and unregisters it when the toggle goes away.
 */
export function createGroupedToggle(
	group: ToggleGroupContext,
	props: ToggleProps,
	generatedId: string,
	selected: (next?: boolean) => boolean | undefined,
	bind: (element: HTMLButtonElement | null) => void
): ToggleState {
	const toggle = new GroupedToggleState(group, props, generatedId, selected, bind);
	let registeredValue: ToggleGroupValue | undefined = untrack(() => props.value);
	untrack(() => toggle.register());

	// Registers again when the value or the disabled state changes (the element registers on
	// its own, when it connects): the group drops the focus of a toggle that turns disabled.
	$effect(() => {
		const value = props.value;
		void props.disabled;
		if (
			registeredValue !== undefined &&
			value !== undefined &&
			!Object.is(registeredValue, value)
		) {
			group.unregisterToggle(registeredValue);
		}
		registeredValue = value;
		toggle.register();
	});

	onDestroy(() => {
		if (registeredValue !== undefined) group.unregisterToggle(registeredValue);
	});
	return toggle;
}
