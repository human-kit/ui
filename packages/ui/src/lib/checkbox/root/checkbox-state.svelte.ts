import { untrack } from 'svelte';
import { submitImplicitly } from '../../primitives/implicit-submit.js';
import {
	Checkable,
	CHECKABLE_PROPS,
	CHECKED,
	DISABLED,
	INDETERMINATE,
	PlainPart,
	READONLY,
	REQUIRED,
	stateAttributes,
	viewOf,
	type Attributes,
	type CheckableProps
} from '../../primitives/checkable.svelte.js';
import { isBound } from '../../primitives/kept-prop.svelte.js';
import type { CheckboxGroupContext } from '../../checkbox-group/root/context.svelte.js';
import type { CheckboxContext, CheckboxState as CheckboxStateName } from './context.js';

// The props that the root renders or handles itself; the others go to the element as they are
// (see `syncRest`). A prop named like an attribute the root renders does not replace it.
const ROOT_PROPS = new Set<string | symbol>([
	...CHECKABLE_PROPS,
	'checked',
	'defaultChecked',
	'controlledChecked',
	'indeterminate',
	'defaultIndeterminate',
	'controlledIndeterminate',
	'onCheckedChange',
	'onIndeterminateChange',
	'data-checkbox-root'
]);

const INDICATOR_PROPS = new Set<string | symbol>([
	...CHECKABLE_PROPS,
	'forceMount',
	'hidden',
	'aria-hidden',
	'data-checkbox-indicator'
]);

export type CheckboxProps = CheckableProps & {
	checked?: boolean;
	defaultChecked?: boolean;
	controlledChecked?: boolean;
	indeterminate?: boolean;
	defaultIndeterminate?: boolean;
	controlledIndeterminate?: boolean;
	onCheckedChange?: (checked: boolean) => void;
	onIndeterminateChange?: (indeterminate: boolean) => void;
};

/** The one state of `checked` and `indeterminate`: indeterminate wins. */
function resolve(checked: unknown, indeterminate: unknown): number {
	return indeterminate ? INDETERMINATE : checked ? CHECKED : 0;
}

/**
 * Everything a checkbox holds. It is also the context that the indicator reads.
 *
 * Inside a `CheckboxGroup.Root` the group owns the checked state, and the checkbox is one entry
 * of its `value` array.
 */
export class CheckboxRootState extends Checkable implements CheckboxContext {
	declare readonly props: CheckboxProps;
	readonly group: CheckboxGroupContext | undefined;
	readonly #initial: number;
	// The state that the checkbox holds itself (`CHECKED`, `INDETERMINATE` or neither), for when
	// no prop carries it.
	#held = $state(0);
	// The states that a parent without a binding gave a value to, one time: from then, `undefined` is
	// the off state. With a binding, `undefined` can be a component between the two that forgot what
	// the checkbox wrote.
	#given = 0;
	#registered = '';
	readonly #owner = Symbol('checkbox-root');

	constructor(props: CheckboxProps, generatedId: string, group: CheckboxGroupContext | undefined) {
		super(props, generatedId, ROOT_PROPS);
		this.group = group;
		const initial = (this.#initial = untrack(() =>
			resolve(
				props.checked ?? props.defaultChecked,
				props.indeterminate ?? props.defaultIndeterminate
			)
		));
		this.#held = initial;
		untrack(() => {
			// Controlled-ness is NOT inferred from the props being defined: `bind:checked={value}`
			// and `checked={value}` are indistinguishable at runtime. It is opt-in per prop. Write
			// the resolved default back, so a `bind:` parent sees it. Skipped when grouped: there the
			// group holds the checked state, and seeding the prop would report a value the group
			// never agreed to.
			const checked = initial === CHECKED;
			if (!group && !props.controlledChecked && props.checked !== checked) {
				this.write('checked', checked);
			}
			const indeterminate = initial === INDETERMINATE;
			if (!props.controlledIndeterminate && props.indeterminate !== indeterminate) {
				this.write('indeterminate', indeterminate);
			}
			if (group) {
				// Registered while the script runs, before the element exists, so the group knows the
				// checkbox at its first render. `sync` repeats it with the element attached, which is
				// what gives the group its DOM order.
				this.#registered = props.value ?? 'on';
				group.registerCheckbox(this.#registered, {
					isDisabled: Boolean(props.disabled),
					form: props.form,
					owner: this.#owner
				});
			}
		});
	}

	// A native checkbox does not toggle on Enter: the key submits the form.
	protected override get togglesOnEnter(): boolean {
		return false;
	}

	// The submission is the default action of the key: it runs after the event went up the page,
	// and only when nothing prevented it.
	protected override submitForm(form: HTMLFormElement, key: KeyboardEvent): void {
		setTimeout(() => {
			if (!key.defaultPrevented) submitImplicitly(form);
		}, 0);
	}

	protected get status(): number {
		const props = this.props;
		const group = this.group;
		const held = this.#held;
		if (props.checked !== undefined && !isBound(props, 'checked')) this.#given |= CHECKED;
		if (props.indeterminate !== undefined && !isBound(props, 'indeterminate')) {
			this.#given |= INDETERMINATE;
		}
		const own = held & ~this.#given;
		return (
			resolve(
				group
					? group.isSelected(props.value ?? 'on')
					: props.controlledChecked
						? props.checked
						: this.holds('checked')
							? held === CHECKED
							: (props.checked ?? own === CHECKED),
				props.controlledIndeterminate
					? props.indeterminate
					: this.holds('indeterminate')
						? held === INDETERMINATE
						: (props.indeterminate ?? own === INDETERMINATE)
			) |
			// A grouped checkbox adds the disabled and read-only state of the group to its own.
			// `required` is NOT among them: native `required` on a checkbox demands THAT box, so
			// spreading it would turn "at least one" into "every one".
			(props.disabled || group?.isDisabled ? DISABLED : 0) |
			(props.readonly || group?.isReadOnly ? READONLY : 0) |
			(props.required ? REQUIRED : 0)
		);
	}

	protected get name() {
		return this.props.name ?? this.group?.name;
	}

	get state(): CheckboxStateName {
		const view = this.view;
		return view & INDETERMINATE ? 'indeterminate' : view & CHECKED ? 'checked' : 'unchecked';
	}
	get isIndeterminate() {
		return (this.view & INDETERMINATE) !== 0;
	}

	#publishState(next: number, event?: Event) {
		const props = this.props;
		const group = this.group;
		const nextChecked = next === CHECKED;
		const nextIndeterminate = next === INDETERMINATE;
		const previous = untrack(() => this.status) & (CHECKED | INDETERMINATE);
		let didChangeChecked = nextChecked !== (previous === CHECKED);
		const ownsChecked = !group && !props.controlledChecked;

		if (group) {
			// The group owns the checked state: it reports the whole selection through its own
			// `value` and `onChange`, and it answers whether it took the change — a group that
			// refuses one must not make this checkbox announce it.
			didChangeChecked = group.setValueSelected(props.value ?? 'on', nextChecked) !== null;
		} else if (ownsChecked) {
			this.write('checked', nextChecked);
		}
		if (!props.controlledIndeterminate) this.write('indeterminate', nextIndeterminate);
		if (ownsChecked || !props.controlledIndeterminate) {
			const held = untrack(() => this.#held);
			this.#held = resolve(
				ownsChecked ? nextChecked : held === CHECKED,
				props.controlledIndeterminate ? held === INDETERMINATE : nextIndeterminate
			);
		}

		if (didChangeChecked) props.onCheckedChange?.(nextChecked);
		if (nextIndeterminate !== (previous === INDETERMINATE)) {
			props.onIndeterminateChange?.(nextIndeterminate);
		}
		this.focusAfter(event);
	}

	protected publish(checked: boolean, event?: Event) {
		this.#publishState(checked ? CHECKED : 0, event);
	}

	protected reset() {
		// The group goes back as a whole.
		if (this.group) return;
		this.#publishState(this.#initial);
	}

	setState(state: CheckboxStateName, event?: Event) {
		if (untrack(() => this.status) & (DISABLED | READONLY)) return;
		this.#publishState(
			state === 'checked' ? CHECKED : state === 'indeterminate' ? INDETERMINATE : 0,
			event
		);
	}

	toggle(event?: Event) {
		this.setChecked(!this.isChecked, event);
	}

	sync() {
		const group = this.group;
		if (group) {
			// Follows a new value or disabled state, and hands the group the element, from the
			// effect that applies the attributes rather than from an effect of its own.
			const value = this.props.value ?? 'on';
			const isDisabled = Boolean(this.props.disabled);
			const form = this.props.form;
			const element = this.element;
			untrack(() => {
				if (this.#registered !== value) group.unregisterCheckbox(this.#registered, this.#owner);
				this.#registered = value;
				group.registerCheckbox(value, { isDisabled, form, element, owner: this.#owner });
			});
		}
		super.sync();
	}

	/** Leaves the group, as the checkbox goes away. */
	unregister() {
		this.group?.unregisterCheckbox(this.#registered, this.#owner);
	}
}

/** An indicator: the state attributes of its checkbox, and its own props. */
export class CheckboxIndicatorState extends PlainPart {
	readonly root: CheckboxContext;

	constructor(props: Record<string | symbol, unknown>, root: CheckboxContext) {
		super(props, INDICATOR_PROPS);
		this.root = root;
	}

	attributes(): Attributes {
		const view = viewOf(this.root);
		const hidden = (view & (CHECKED | INDETERMINATE)) === 0;
		return {
			...stateAttributes(view),
			hidden: hidden ? '' : undefined,
			'aria-hidden': hidden ? 'true' : undefined
		};
	}
}
