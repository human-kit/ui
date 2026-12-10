import { expect } from 'vitest';

/**
 * Styles a collapsible panel the way the docs and the README tell consumers to: the measured
 * size as its height, and the collapsed state while `data-starting-style` / `data-ending-style`
 * are set. Without them a panel stuck in `starting` still looks open to a test, which is how a
 * panel that never opened reached production. Returns the function that removes them.
 */
export function installCollapseStyles(name: 'collapsible' | 'accordion'): () => void {
	const style = document.createElement('style');
	style.textContent = `
		[data-${name}-panel] {
			height: var(--${name}-panel-height);
			overflow: hidden;
			opacity: 1;
			transition: height 30ms ease-out, opacity 30ms ease-out;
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
