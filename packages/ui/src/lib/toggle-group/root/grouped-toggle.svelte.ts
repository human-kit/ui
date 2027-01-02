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
 * makes one (see `setToggleGroupContext`), so a toggle on its own does not load this. It always has
 * a value: `#register` throws without one.
 */
class GroupedToggleState extends ToggleState {
	declare group: ToggleGroupContext;
	#registered: ToggleGroupValue | undefined;

	constructor(group: ToggleGroupContext, props: ToggleProps, generatedId: string) {
		super(props, generatedId);
		this.group = group;
		untrack(() => this.#register());
		onDestroy(() => this.#unregister());
	}

	/** Registers the toggle with its group, with its current value, state and element. */
	#register() {
		const { group, element } = this;
		const { value, disabled } = this.props;
		if (value === undefined) {
			throw new Error('Toggle.Root must provide a `value` when used inside `ToggleGroup.Root`.');
		}
		const isMoved = !Object.is(this.#registered, value);
		if (isMoved) this.#unregister();
		this.#registered = value;
		group.registerToggle(value, { isDisabled: disabled, element, owner: this });
		// The focus stays on the element, which has another value now.
		if (isMoved && element?.matches(':focus')) group.setFocusedValue(value);
	}

	/** Leaves the group, as the toggle goes away. */
	#unregister() {
		this.group.unregisterToggle(this.#registered!, this);
	}

	/**
	 * Registers again when the value, the disabled state or the element changes, from the effect that
	 * applies the attributes: the group drops the focus of a toggle that turns disabled, and it reads
	 * its DOM order from the elements.
	 */
	sync() {
		this.#register();
		super.sync();
	}

	get view(): number {
		const group = this.group;
		const value = this.props.value!;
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
		return view & TABBABLE ? 0 : -1;
	}

	setFocusVisible(visible: boolean) {
		this.group.setFocusVisible(visible);
	}

	focusChanged(focused: boolean) {
		const value = this.props.value!;
		if (focused) {
			this.group.setFocusedValue(value);
		} else if (this.group.isFocused(value)) {
			this.group.setFocusedValue(null);
			this.group.setFocusVisible(false);
		}
	}

	setSelected() {
		if (this.view & DISABLED) return;
		const nextGroupedSelected = this.group.toggleValue(this.props.value!);
		if (nextGroupedSelected !== null) this.props.onChange?.(nextGroupedSelected);
	}
}

/** Makes the state of a toggle in `group`. Called while the toggle component initializes. */
export function createGroupedToggle(
	group: ToggleGroupContext,
	props: ToggleProps,
	generatedId: string
): ToggleState {
	return new GroupedToggleState(group, props, generatedId);
}
