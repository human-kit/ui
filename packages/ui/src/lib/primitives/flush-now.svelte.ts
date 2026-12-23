import { flushSync } from 'svelte';

let _flushes = $state.raw(0);

/**
 * `flushSync` for code that an effect of the page can call. After a flush in an effect, Svelte
 * fails with "Cannot read properties of null" if that effect wrote state that it also reads: the
 * flush took the batch away. A write opens a new one.
 */
export function flushNow() {
	flushSync();
	_flushes++;
}
