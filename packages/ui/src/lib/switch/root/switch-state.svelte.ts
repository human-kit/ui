import { untrack } from 'svelte';
import {
	Checkable,
	CHECKABLE_PROPS,
	CHECKED,
	DISABLED,
	PlainPart,
	READONLY,
	REQUIRED,
	stateAttributes,
	viewOf,
	type Attributes,
	type CheckableProps
} from '../../primitives/checkable.svelte.js';
import { isBound } from '../../primitives/kept-prop.svelte.js';
import type { SwitchContext } from './context.js';

// The props that the root renders or handles itself; the others go to the element as they are
// (see `syncRest`). A prop named like an attribute the root renders does not replace it.
const ROOT_PROPS = new Set<string | symbol>([
	...CHECKABLE_PROPS,
	'checked',
	'defaultChecked',
	'controlledChecked',
	'onCheckedChange',
	'data-switch-root'
]);

const THUMB_PROPS = new Set<string | symbol>([
	...CHECKABLE_PROPS,
	'aria-hidden',
	'data-switch-thumb'
]);

export type SwitchProps = CheckableProps & {
	checked?: boolean;
	defaultChecked?: boolean;
	controlledChecked?: boolean;
	onCheckedChange?: (checked: boolean) => void;
};

/** Everything a switch holds. It is also the context that the thumb reads. */
export class SwitchState extends Checkable implements SwitchContext {
	declare readonly props: SwitchProps;
	readonly #initial: boolean;
	// The checked state that the switch holds itself, for when no prop carries it.
	#held = $state(false);
	// A parent without a binding gave `checked` a value: from then, `undefined` is the off state. With a
	// binding, `undefined` can be a component between the two that forgot what the switch wrote.
	#isGiven = false;

	constructor(props: SwitchProps, generatedId: string) {
		super(props, generatedId, ROOT_PROPS);
		const checked = untrack(() => props.checked);
		const initial = (this.#initial = Boolean(checked ?? untrack(() => props.defaultChecked)));
		this.#held = initial;
		// Controlled-ness is NOT inferred from `checked` being defined: `bind:checked={value}` and
		// `checked={value}` are indistinguishable at runtime. It is opt-in via `controlledChecked`.
		// Write the resolved default back, so a `bind:` parent sees it.
		if (!untrack(() => props.controlledChecked) && checked !== initial) {
			this.write('checked', initial);
		}
	}

	protected get status(): number {
		const props = this.props;
		// Read in each case: the first press writes it while `checked` still has the value.
		const held = this.#held;
		const given = props.checked;
		this.#isGiven ||= given !== undefined && !isBound(props, 'checked');
		const checked = props.controlledChecked
			? given
			: this.holds('checked')
				? held
				: (given ?? (!this.#isGiven && held));
		return (
			(checked ? CHECKED : 0) |
			(props.disabled ? DISABLED : 0) |
			(props.readonly ? READONLY : 0) |
			(props.required ? REQUIRED : 0)
		);
	}

	protected publish(next: boolean, event?: Event) {
		const props = this.props;
		const previous = (untrack(() => this.status) & CHECKED) !== 0;
		if (!props.controlledChecked) {
			this.#held = next;
			this.write('checked', next);
		}
		if (next !== previous) props.onCheckedChange?.(next);
		this.focusAfter(event);
	}

	protected reset() {
		this.publish(this.#initial);
	}

	toggle(event?: Event) {
		this.setChecked(!this.isChecked, event);
	}
}

/** A thumb: the state attributes of its switch, and its own props. */
export class SwitchThumbState extends PlainPart {
	readonly root: SwitchContext;

	constructor(props: Record<string | symbol, unknown>, root: SwitchContext) {
		super(props, THUMB_PROPS);
		this.root = root;
	}

	attributes(): Attributes {
		return stateAttributes(viewOf(this.root));
	}
}
