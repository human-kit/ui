import { expect } from 'vitest';

export function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	return document.querySelector<T>(`[data-testid="${id}"]`)!;
}

export const frames = (count = 2) =>
	new Promise<void>((resolve) => {
		const step = () => (count-- > 0 ? requestAnimationFrame(step) : resolve());
		step();
	});

/** Waits for the first measure of the scroll area, which comes with the first frame. */
export const measured = () =>
	expect
		.poll(() => {
			const root = byTestId('root');
			return root.hasAttribute('data-has-overflow-y') || root.hasAttribute('data-has-overflow-x');
		})
		.toBe(true);

/** The distance of the thumb from the start of its track. */
export function thumbOffset(axis: 'x' | 'y' = 'y') {
	const bar = byTestId(`bar-${axis}`).getBoundingClientRect();
	const thumb = byTestId(`thumb-${axis}`).getBoundingClientRect();
	return Math.round(axis === 'y' ? thumb.top - bar.top : thumb.left - bar.left);
}
