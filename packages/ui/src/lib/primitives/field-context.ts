import { getContext, setContext } from 'svelte';

type Props = Record<string | symbol, unknown>;

/** What `Field.Root` gives to the control in it. The getters are reactive. */
export interface FieldControl {
	/** The id for the element that the label names, unless the control has one of its own. */
	readonly id: string;
	readonly name: string | undefined;
	readonly labelledBy: string | undefined;
	readonly describedBy: string | undefined;
	readonly disabled: boolean;
	readonly required: boolean;
	readonly invalid: boolean;
	/** The id of the element: its own one, which the label then follows, or the one of the field. */
	claim(own: string | null | undefined): string;
	/** The own `aria-describedby`, and the one of the field after it. */
	describe(own: string | null | undefined): string | undefined;
	/** `props` with the name and the description of the field, for the element with the focus. */
	named<T extends object>(props: T): T;
	/** `named`, and the `name` of the form value. */
	rest<T extends object>(props: T): T;
	/** `rest`, and the id and the states, for a control that reads all of its props from one object. */
	merge<T extends object>(props: T): T;
	/**
	 * Follows a value that changes with no native `input` event. `reset` puts the start value back,
	 * for a control that does not follow a form reset itself. `submit` makes the field render the
	 * hidden inputs, for a control that submits no value.
	 */
	track<V>(value: () => V, reset?: (initial: V) => void, submit?: boolean): void;
}

const FIELD = Symbol('field');

// A `getContext` makes a map for the component that calls it. A page with no field pays for none.
let used = false;

/** Gives the first control below the current component to `take`. */
export function provideField(take: () => FieldControl): void {
	used = true;
	setContext(FIELD, take);
}

/**
 * The field around a control, or `undefined`. Call it during setup.
 *
 * The controls inside this one (the checkboxes of a group, a search input in a popover) get none.
 */
export function takeField(): FieldControl | undefined {
	if (!used) return;
	const take = getContext<(() => FieldControl) | null | undefined>(FIELD);
	if (!take) return;
	setContext(FIELD, null);
	return take();
}

/** `props`, or `props` with what the field around the control gives. */
export function withField<T extends Props>(props: T): T {
	return takeField()?.merge(props) ?? props;
}
