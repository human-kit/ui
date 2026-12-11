import { expect } from 'vitest';

/**
 * Styles a collapsible panel the way the docs and the README tell consumers to: the measured
 * size as its height, and the collapsed state while `data-starting-style` / `data-ending-style`
 * are set. Without them a panel stuck in `starting` still looks open to a test, which is how a
 * panel that never opened reached production. Returns the function that removes them.
 */
export function installCollapseStyles(
	name: 'collapsible' | 'accordion',
	duration = 30
): () => void {
	const style = document.createElement('style');
	style.textContent = `
		[data-${name}-panel] {
			height: var(--${name}-panel-height);
			overflow: hidden;
			opacity: 1;
			transition: height ${duration}ms ease-out, opacity ${duration}ms ease-out;
		}
		[data-${name}-panel][data-starting-style],
		[data-${name}-panel][data-ending-style] {
			height: 0;
			opacity: 0;
		}
	`;
	document.head.append(style);
	return () => style.remove();
}

/**
 * Waits for an open panel to finish its open: the starting style is gone, the panel is as tall
 * as its content and fully opaque.
 */
export async function expectSettledOpen(panel: HTMLElement): Promise<void> {
	const content = panel.firstElementChild as HTMLElement | null;
	await expect.poll(() => panel.hasAttribute('data-starting-style')).toBe(false);
	expect(panel.hidden).toBe(false);
	expect(content).not.toBeNull();
	await expect
		.poll(() =>
			Math.abs(panel.getBoundingClientRect().height - content!.getBoundingClientRect().height)
		)
		.toBeLessThan(1);
	expect(content!.getBoundingClientRect().height).toBeGreaterThan(0);
	await expect.poll(() => getComputedStyle(panel).opacity).toBe('1');
}

/** Waits for a closed panel to come to rest: hidden, with no transition style left. */
export async function expectSettledClosed(panel: HTMLElement): Promise<void> {
	await expect.poll(() => panel.hidden).toBe(true);
	expect(panel.hasAttribute('data-starting-style')).toBe(false);
	expect(panel.hasAttribute('data-ending-style')).toBe(false);
}

/**
 * Samples a panel that is open when it mounts on every frame for `frames` frames, and expects
 * it to stand still: as tall as its content, fully opaque and never in the starting style. A
 * panel that measured its content before it was in the document took 0 as its size and then
 * grew to the content under the transition, each time its parent mounted it (the navigation
 * drawer of the docs did that on every open). Use it with a transition long enough to see.
 */
export async function expectOpenWithoutMotion(
	panel: HTMLElement,
	name: 'collapsible' | 'accordion',
	frames = 10
): Promise<void> {
	const content = panel.firstElementChild as HTMLElement;
	const samples: {
		height: number;
		content: number;
		size: string;
		opacity: string;
		starting: boolean;
	}[] = [];
	for (let frame = 0; frame < frames; frame++) {
		samples.push({
			height: Math.round(panel.getBoundingClientRect().height),
			content: Math.round(content.getBoundingClientRect().height),
			size: panel.style.getPropertyValue(`--${name}-panel-height`),
			opacity: getComputedStyle(panel).opacity,
			starting: panel.hasAttribute('data-starting-style')
		});
		await new Promise((resolve) => requestAnimationFrame(resolve));
	}
	expect(samples[0].content).toBeGreaterThan(0);
	for (const sample of samples) {
		expect(sample, JSON.stringify(samples)).toEqual({
			height: sample.content,
			content: samples[0].content,
			// Unset (the panel's own height) or the content's size, never a collapsed 0.
			size: sample.size === '0px' ? 'not 0px' : sample.size,
			opacity: '1',
			starting: false
		});
	}
}
