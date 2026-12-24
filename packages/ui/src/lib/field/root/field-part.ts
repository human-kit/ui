import { ElementPart } from '../../primitives/element-part.js';
import type { FieldState } from './field-state.svelte.js';

// The props that the parts handle themselves, with the names that Svelte puts on the props object.
const OWN = new Set<string | symbol>([
	...['$$slots', '$$events', '$$legacy', 'children', 'class', 'element', 'id', 'persistent'],
	...['name', 'error', 'invalid', 'required', 'disabled', 'validate', 'messages'],
	...['hidden', 'aria-live']
]);

/** The element of a part of a field, with the state of the field as attributes. */
export class FieldPart extends ElementPart {
	readonly field: FieldState;
	readonly #extra:
		((props: Record<string | symbol, unknown>) => Record<string, unknown>) | undefined;

	constructor(
		props: object,
		field: FieldState,
		fixed: Record<string, string>,
		bind: (element: HTMLElement | null) => void,
		extra?: (props: Record<string | symbol, unknown>) => Record<string, unknown>,
		content?: () => unknown
	) {
		super(props as Record<string | symbol, unknown>, OWN, fixed, bind, content);
		this.field = field;
		this.#extra = extra;
	}

	override get attributes(): Record<string, unknown> {
		return {
			class: this.props.class,
			...fieldAttributes(this.field),
			...this.#extra?.(this.props)
		};
	}
}

export function fieldAttributes(field: FieldState) {
	return {
		'data-invalid': field.invalid || undefined,
		'data-required': field.required || undefined,
		'data-disabled': field.disabled || undefined
	};
}
