import { getContext, setContext } from 'svelte';
import type { GanttState } from './state.svelte.js';

const KEY = Symbol('gantt');

export function setGanttContext(state: GanttState): GanttState {
	return setContext(KEY, state);
}

export function useGanttContext(part: string): GanttState {
	const state = getContext<GanttState | undefined>(KEY);
	if (!state) throw new Error(`${part} must be used inside a Gantt.Root`);
	return state;
}
