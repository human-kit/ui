import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { classNames } from './class-names.svelte.js';

describe('classNames', () => {
	it('tells only the readers of the key that changed, also for a new object', () => {
		type Classes = { slot?: string; column?: string };
		let classes = $state.raw<Classes | undefined>({ slot: 'a', column: 'b' });
		const names = classNames(['slot', 'column'], () => classes);
		const seen: string[] = [];
		const stop = $effect.root(() => {
			$effect(() => void seen.push(`slot ${names.slot}`));
			$effect(() => void seen.push(`column ${names.column}`));
		});
		flushSync();
		expect(seen.splice(0)).toEqual(['slot a', 'column b']);
		classes = { slot: 'a', column: 'c' };
		flushSync();
		expect(seen.splice(0)).toEqual(['column c']);
		classes = undefined;
		flushSync();
		expect(seen).toEqual(['slot undefined', 'column undefined']);
		stop();
	});
});
