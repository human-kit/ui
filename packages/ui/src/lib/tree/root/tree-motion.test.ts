import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { linear } from 'svelte/easing';
import TreeTest from './tree-test.svelte';
import { collapseMotion } from '../../primitives/collapse-motion.js';
import {
	framesFor,
	framesUntil,
	heightAnimation,
	nextFrame,
	seekAnimation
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
	await render(TreeTest, {
		defaultExpandedKeys,
		itemTransition,
		onContext: (value: TreeContext) => (context = value)
	});
	await expect.poll(() => context).toBeTruthy();
	await expect.poll(() => row('Documents')).toBeTruthy();
	const full = height('Documents');
	expect(full).toBeGreaterThan(10);
	return { tree: context!, full, directions };
}

describe('Tree: a toggle in the middle of the row transition', () => {
	// The tests hold each transition at a part of its time (see `seekAnimation`), and read the
	// animation that the toggle makes. The wall clock does not matter: a frame that comes late
	// on a slow machine changes nothing.
	it('closes a branch from the height its rows have when the expand is interrupted', async () => {
		const { tree, full } = await mount();

		tree.expandNode('documents');
		const expand = await framesFor(() => heightAnimation(row('Reports'), 'up'));
		seekAnimation(expand.animation, 0.5);
		await nextFrame();
		const open = height('Reports');
		expect(open).toBeGreaterThan(full * 0.4);
		expect(open).toBeLessThan(full * 0.6);

		tree.collapseNode('documents');
		const collapse = await framesFor(() => heightAnimation(row('Reports'), 'down'));
		// It goes down from where the row is: not from its full height, and not from 0.
		expect(Math.abs(collapse.from - open)).toBeLessThan(1);
		expect(collapse.to).toBe(0);
		// The way back goes at the speed of the transition: the time of the part that was open,
		// not the full duration for a part of the height.
		expect(Math.abs(collapse.duration - (DURATION * open) / full)).toBeLessThan(DURATION * 0.02);

		// Halfway, the row has half of the height that it started with.
		seekAnimation(collapse.animation, 0.5);
		await nextFrame();
		expect(Math.abs(height('Reports') - open / 2)).toBeLessThan(1);

		collapse.animation.play();
		await framesUntil(() => !row('Reports'));
		expect(row('Budget')).toBeUndefined();
		expect(tree.isExpanded('documents')).toBe(false);
	});

	it('opens a branch from the height its rows have when the collapse is interrupted', async () => {
		const { tree, full } = await mount(DURATION, ['documents']);
		await expect.poll(() => height('Reports')).toBe(full);

		tree.collapseNode('documents');
		const collapse = await framesFor(() => heightAnimation(row('Reports'), 'down'));
		seekAnimation(collapse.animation, 0.4);
		await nextFrame();
		const open = height('Reports');
		expect(open).toBeGreaterThan(full * 0.5);
		expect(open).toBeLessThan(full * 0.7);

		tree.expandNode('documents');
		const expand = await framesFor(() => heightAnimation(row('Reports'), 'up'));
		expect(Math.abs(expand.from - open)).toBeLessThan(1);
		expect(Math.abs(expand.to - full)).toBeLessThan(1);
		// The way back lasts for the part that was not open.
		expect(Math.abs(expand.duration - (DURATION * (full - open)) / full)).toBeLessThan(
			DURATION * 0.02
		);

		seekAnimation(expand.animation, 0.5);
		await nextFrame();
		expect(Math.abs(height('Reports') - (open + full) / 2)).toBeLessThan(1);

		expand.animation.play();
		await expect.poll(() => height('Reports')).toBe(full);
		expect(tree.isExpanded('documents')).toBe(true);
	});

	// Each toggle comes when the row is in the middle of the last one: it is held there.
	it('keeps the rows in the DOM while each toggle interrupts the one before', async () => {
		const { tree, full, directions } = await mount();

		let last = 0;
		let motion: ReturnType<typeof heightAnimation>;
		for (let toggle = 0; toggle < 6; toggle++) {
			tree.toggleNodeExpansion('documents');
			const opens = toggle % 2 === 0;
			motion = await framesFor(() => heightAnimation(row('Reports'), opens ? 'up' : 'down'));
			// Each one starts where the one before stopped.
			expect(Math.abs(motion.from - last)).toBeLessThan(1);
			// The branch opens more than it closes, so no close gets to 0 before the last one.
			const part = opens ? 0.6 : 0.3;
			seekAnimation(motion.animation, part);
			await nextFrame();
			const expected = motion.from + (motion.to - motion.from) * part;
			expect(Math.abs(height('Reports') - expected)).toBeLessThan(1);
			last = height('Reports');
			expect(row('Reports')).toBeTruthy();
			expect(row('Budget')).toBeTruthy();
		}
		expect(last).toBeLessThan(full);
		motion!.animation.play();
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
