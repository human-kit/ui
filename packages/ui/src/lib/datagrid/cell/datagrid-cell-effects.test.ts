import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { flushSync } from 'svelte';
// @ts-expect-error svelte ships no types for its internals
import { active_effect } from 'svelte/internal/client'; // eslint-disable-line svelte/no-svelte-internal -- counts a cell's effects, which only the runtime exposes
import DataGridCellEffectsTest from './datagrid-cell-effects-test.svelte';

type EffectNode = { parent: EffectNode | null; first: EffectNode | null; next: EffectNode | null };

function countEffects(top: EffectNode) {
	let total = 0;
	const walk = (effect: EffectNode | null) => {
		for (let e = effect; e; e = e.next) {
			total += 1;
			walk(e.first);
		}
	};
	walk(top.first);
	return total;
}

// Every effect a cell makes is paid again for each cell a virtualized table creates and destroys
// while it scrolls. This counts them in Svelte's effect tree, against a plain `<div>` in the same
// `{#each}`, so what the table's own items cost is not counted.

async function effects(count: number, plain: boolean) {
	let tree: EffectNode | undefined;
	const view = await render(DataGridCellEffectsTest, {
		count,
		plain,
		findTop: () => {
			let top = active_effect as EffectNode;
			while (top.parent) top = top.parent;
			tree = top;
		}
	});
	flushSync();
	const total = countEffects(tree!);
	view.unmount();
	return total;
}

async function perItem(plain: boolean) {
	const items = 20;
	return ((await effects(items, plain)) - (await effects(0, plain))) / items;
}

describe('DataGrid.Cell effect budget', () => {
	// Now: the action that ends its registrations, the focus registry, the attributes, and the
	// children block with its branch. Before, it was eight (`{@attach}` alone is three).
	it('creates no more than five effects beyond what a plain element in the same each does', async () => {
		const overhead = (await perItem(false)) - (await perItem(true));
		expect(overhead).toBeLessThanOrEqual(5);
	});
});
