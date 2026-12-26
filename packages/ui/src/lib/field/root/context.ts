import { getContext, setContext } from 'svelte';
import type { FieldState } from './field-state.svelte.js';

const KEY = Symbol('field-root');

/** The state of a field, for a part of your own. */
export type FieldContext = Pick<
	FieldState,
	'id' | 'name' | 'errors' | 'invalid' | 'required' | 'disabled' | 'touched' | 'dirty'
>;

export function setFieldContext(state: FieldState): void {
	setContext(KEY, state);
}

/** The state of the field around a part of your own, or `undefined`. */
export function getFieldContext(): FieldContext | undefined {
	return getContext<FieldState | undefined>(KEY);
}

export function useField(part: string): FieldState {
	const state = getContext<FieldState | undefined>(KEY);
	if (!state) throw new Error(`[${part}] must be used in a Field.Root.`);
	return state;
}
