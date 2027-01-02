import { flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { highlightReader } from './highlight.js';

describe('highlightReader', () => {
	it('runs only the item that loses the highlight and the one that gets it', () => {
		const focusedId = writable<string | number | null>(null);
		const shown = new Map<number, boolean>();
		let runs = 0;
		const stop = $effect.root(() => {
			for (let id = 0; id < 100; id++) {
				const read = highlightReader(focusedId);
				const isHighlighted = $derived.by(() => {
					runs++;
					return read(id);
				});
				$effect(() => {
					shown.set(id, isHighlighted);
				});
			}
		});
		const highlighted = () => [...shown].filter(([, is]) => is).map(([id]) => id);
		flushSync();
		expect(highlighted()).toEqual([]);

		runs = 0;
		focusedId.set(3);
		flushSync();
		expect(highlighted()).toEqual([3]);
		expect(runs).toBe(1);

		// The identifier of a row in the DOM is text.
		focusedId.set('4');
		flushSync();
		expect(highlighted()).toEqual([4]);
		expect(runs).toBe(3);

		focusedId.set(null);
		flushSync();
		expect(highlighted()).toEqual([]);
		expect(runs).toBe(4);
		stop();
	});

	it('follows an item that gets a different identifier', () => {
		const focusedId = writable<string | number | null>('b');
		let id = $state('a');
		let shown = false;
		const stop = $effect.root(() => {
			const read = highlightReader(focusedId);
			const isHighlighted = $derived(read(id));
			$effect(() => {
				shown = isHighlighted;
			});
		});
		flushSync();
		expect(shown).toBe(false);
		id = 'b';
		flushSync();
		expect(shown).toBe(true);
		focusedId.set('a');
		flushSync();
		expect(shown).toBe(false);
		id = 'a';
		flushSync();
		expect(shown).toBe(true);
		stop();
	});
});
