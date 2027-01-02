import { getContext, setContext } from 'svelte';
import type { SchedulerState } from './state.svelte.js';

const KEY = Symbol('scheduler');

export function setSchedulerContext(state: SchedulerState): SchedulerState {
	return setContext(KEY, state);
}

export function useSchedulerContext(part: string): SchedulerState {
	const state = getContext<SchedulerState | undefined>(KEY);
	if (!state) throw new Error(`${part} must be used inside a Scheduler.Root`);
	return state;
}
