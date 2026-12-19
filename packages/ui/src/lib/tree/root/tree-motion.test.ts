import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { linear } from 'svelte/easing';
import TreeTest from './tree-test.svelte';
import { collapseMotion } from '../../primitives/collapse-motion.js';
import {
	expectTurn,
	framesUntil,
	nextFrame,
	sampleHeight
} from '../../test-utils/motion-frames.js';
import type { TreeContext, TreeItemTransition } from '../index.js';

const DURATION = 400;

function row(text: string) {
	return Array.from(document.querySelectorAll<HTMLElement>('[data-tree-item]')).find((element) =>
		element.textContent?.includes(text)
	);
}

/** The height of a row, or -1 when the row is not in the DOM. */
const height = (text: string) => row(text)?.getBoundingClientRect().height ?? -1;

async function mount(duration = DURATION, defaultExpandedKeys: string[] = []) {
	let context: TreeContext | undefined;
	const directions: string[] = [];
	const itemTransition: TreeItemTransition = (node, _params, options) => {
		directions.push(options.direction);
		return collapseMotion(node, { duration, easing: linear });
	};
	render(TreeTest, {
		defaultExpandedKeys,
		itemTransition,
		onContext: (value: TreeContext) => (context = value)
	});
	await expect.poll(() => context).toBeTruthy();
	await expect.poll(() => row('Documents')).toBeTruthy();
	const full = height('Documents');
	expect(full).toBeGreaterThan(10);
	// The distance of one frame at 60 frames per second.
	const step = (full / duration) * (1000 / 60);
	return { tree: context!, full, step, directions };
}

describe('Tree: a toggle in the middle of the row transition', () => {
	it('closes a branch from the height its rows have when the expand is interrupted', async () => {
		const { tree, full, step } = await mount();

		tree.expandNode('documents');
		await framesUntil(() => height('Reports') >= full * 0.4);
		expect(height('Reports')).toBeLessThan(full * 0.9);
		tree.collapseNode('documents');
		// Svelte starts the exit a frame after the collapse, so the expand goes on for that
		// frame. After it the row goes down from where it is: it never jumps to its full
		// height or to 0, and it does not wait for the expand to end.
		const samples = await sampleHeight(DURATION * 0.3, () => height('Reports'));
		expectTurn(samples, 'down', full / DURATION, step, 2);
		// The way back goes at the speed of the transition: the time of the part that was open,
		// not the full duration for a part of the height.
		const [first, last] = [samples[3], samples.at(-1)!];
		expect((first.height - last.height) / (last.at - first.at)).toBeGreaterThan(
			(full / DURATION) * 0.75
		);
		await framesUntil(() => !row('Reports'));
		expect(row('Budget')).toBeUndefined();
		expect(tree.isExpanded('documents')).toBe(false);
	});

	it('opens a branch from the height its rows have when the collapse is interrupted', async () => {
		const { tree, full, step } = await mount(DURATION, ['documents']);
		await expect.poll(() => height('Reports')).toBe(full);

		tree.collapseNode('documents');
		await framesUntil(() => height('Reports') <= full * 0.6);
		expect(height('Reports')).toBeGreaterThan(full * 0.1);
		tree.expandNode('documents');
		const samples = await sampleHeight(DURATION * 0.3, () => height('Reports'));
		expectTurn(samples, 'up', full / DURATION, step, 2);
		await expect.poll(() => height('Reports')).toBe(full);
		expect(tree.isExpanded('documents')).toBe(true);
	});

	// Each toggle comes when the row moved from the last one: all of them interrupt a
	// transition, on any machine.
	it('keeps the rows in the DOM while each toggle interrupts the one before', async () => {
		const { tree, full, step, directions } = await mount();

		let last = 0;
		for (let toggle = 0; toggle < 6; toggle++) {
			tree.toggleNodeExpansion('documents');
			// The branch opens more than it closes, so no close gets to 0 before the last one.
			const opens = toggle % 2 === 0;
			const move = full * (opens ? 0.4 : 0.2);
			const from = last;
			await framesUntil(() =>
				opens ? height('Reports') >= from + move : height('Reports') <= from - move
			);
			const now = height('Reports');
			// Svelte starts each change a frame late: the row first goes on for that frame.
			expect(Math.abs(now - last)).toBeLessThan(move + step * 4);
			last = now;
			expect(row('Reports')).toBeTruthy();
			expect(row('Budget')).toBeTruthy();
		}
		await framesUntil(() => !row('Reports'));
		expect(row('Budget')).toBeUndefined();
		// One transition per row went back and forth: no new one started in the middle.
		expect(directions).toEqual(['in', 'in']);
	});

	for (const toggles of [5, 6]) {
		const open = toggles % 2 === 1;
		it(`ends ${open ? 'expanded' : 'collapsed'} after ${toggles} toggles in 200 ms`, async () => {
			const { tree, full } = await mount(150);

			for (let toggle = 0; toggle < toggles; toggle++) {
				tree.toggleNodeExpansion('documents');
				await new Promise((resolve) => setTimeout(resolve, 40));
			}

			expect(tree.isExpanded('documents')).toBe(open);
			if (open) {
				await expect.poll(() => height('Reports')).toBe(full);
				await framesUntil(() => row('Reports')!.getAnimations().length === 0);
			} else {
				await framesUntil(() => !row('Reports'));
			}
			for (let frame = 0; frame < 5; frame++) await nextFrame();

			for (const text of ['Reports', 'Budget']) {
				const element = row(text);
				if (!open) {
					expect(element).toBeUndefined();
					continue;
				}
				// At rest: the full height, no animation, and no style or `inert` of the transition.
				expect(element!.getBoundingClientRect().height).toBe(full);
				expect(element!.getAnimations()).toHaveLength(0);
				expect(element!.inert).toBe(false);
				expect(element!.style.height).toBe('');
				expect(element!.style.overflow).toBe('');
				expect(getComputedStyle(element!).opacity).toBe('1');
			}
			expect(document.querySelectorAll('[data-tree-item]')).toHaveLength(open ? 5 : 3);
		});
	}
});
