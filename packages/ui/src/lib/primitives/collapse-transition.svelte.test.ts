import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';

import CollapseTransitionTest from './collapse-transition-test.svelte';
import { createCollapseTransition, exactSize } from './collapse-transition.svelte.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function panel() {
	return document.querySelector('[data-testid="panel"]');
}

function toggle() {
	return document.querySelector<HTMLButtonElement>('[data-testid="toggle"]')!;
}

describe('createCollapseTransition', () => {
	it('starts unmounted when closed and not kept mounted', async () => {
		await render(CollapseTransitionTest, { initialOpen: false, forceMount: false });
		expect(panel()?.getAttribute('data-mounted')).toBe('false');
	});

	it('stays mounted when closed but kept mounted', async () => {
		await render(CollapseTransitionTest, { initialOpen: false, forceMount: true });
		expect(panel()?.getAttribute('data-mounted')).toBe('true');
	});

	it('mounts immediately on open, then unmounts only after the exit animation finishes', async () => {
		await render(CollapseTransitionTest, { initialOpen: false, forceMount: false });
		expect(panel()?.getAttribute('data-mounted')).toBe('false');

		// Open: content mounts right away so the enter transition has something to animate.
		await userEvent.click(toggle());
		expect(panel()?.getAttribute('data-mounted')).toBe('true');
		await expect.poll(() => panel()?.getAttribute('data-status')).toBe('idle');

		// Close: stays mounted and marked `ending` while it animates out...
		await userEvent.click(toggle());
		await expect.poll(() => panel()?.getAttribute('data-status')).toBe('ending');
		expect(panel()?.getAttribute('data-mounted')).toBe('true');

		// ...then unmounts once the animation completes.
		await expect.poll(() => panel()?.getAttribute('data-mounted')).toBe('false');
		expect(panel()?.getAttribute('data-status')).toBe('idle');
	});

	it('keeps the content through the whole exit transition', async () => {
		const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
		await render(CollapseTransitionTest, { duration: 300 });
		await userEvent.click(toggle());
		await expect.poll(() => panel()?.getAttribute('data-status')).toBe('idle');
		// The open transition ends first: a close in the middle of it reverses it, shorter.
		await wait(400);
		await userEvent.click(toggle());
		await expect.poll(() => panel()?.getAttribute('data-status')).toBe('ending');
		await wait(120);
		expect(panel()?.getAttribute('data-mounted')).toBe('true');
		await expect.poll(() => panel()?.getAttribute('data-mounted')).toBe('false');
	});

	it('does not wait for an animation that repeats without end', async () => {
		await render(CollapseTransitionTest);
		await userEvent.click(toggle());
		await expect.poll(() => panel()?.getAttribute('data-status')).toBe('idle');
		(panel() as HTMLElement).animate([{ opacity: 1 }, { opacity: 0.9 }], {
			duration: 100,
			iterations: Infinity
		});
		await userEvent.click(toggle());
		await expect.poll(() => panel()?.getAttribute('data-mounted')).toBe('false');
	});
});

describe('a panel that hands its element over again while it opens', () => {
	// The order of the panels: the template effect follows `open` and mounts the content, and
	// `hostContent` re-runs on it, so it takes the panel away (`setPanel(null)`) and hands it back
	// before the release frames run. The open must still finish.
	it('releases the starting style after the panel is taken away and handed back', async () => {
		let open = $state(false);
		const collapse = createCollapseTransition(
			() => open,
			() => false
		);
		const panel = document.createElement('div');
		const content = document.createElement('div');
		content.style.height = '40px';
		panel.append(content);
		document.body.append(panel);
		try {
			collapse.setPanel(panel);
			open = true;
			collapse.follow();
			expect(collapse.status).toBe('starting');

			collapse.setPanel(null);
			collapse.setPanel(panel);
			collapse.setPanel(panel, content);

			for (let i = 0; i < 4; i++) await frame();
			expect(collapse.status).toBeUndefined();
			expect(collapse.mounted).toBe(true);
			expect(collapse.height).toBe(40);
		} finally {
			panel.remove();
		}
	});

	it('does not release the starting style when the panel closed again before the frames', async () => {
		let open = $state(false);
		const collapse = createCollapseTransition(
			() => open,
			() => false
		);
		const panel = document.createElement('div');
		document.body.append(panel);
		try {
			collapse.setPanel(panel);
			open = true;
			collapse.follow();
			collapse.setPanel(null);
			collapse.setPanel(panel);
			open = false;
			collapse.follow();
			expect(collapse.status).toBe('ending');
			for (let i = 0; i < 4; i++) await frame();
			expect(collapse.status).toBeUndefined();
			expect(collapse.mounted).toBe(false);
		} finally {
			panel.remove();
		}
	});
});

describe('exactSize', () => {
	it('keeps the half pixel the scroll size rounds away', () => {
		expect(exactSize(58, 57.5)).toBe(57.5);
		expect(exactSize(57, 57.4)).toBe(57.4);
	});

	it('opens to the scroll size when the content overflows its box', () => {
		expect(exactSize(80, 57.5)).toBe(80);
	});
});
