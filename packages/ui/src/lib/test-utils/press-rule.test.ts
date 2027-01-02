import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import PressPartsTest from './press-parts-test.svelte';
import { createFinger, wait } from './real-input.js';

// In a file of its own: no test before this one can take the rule out of the page, or put it there.
describe.skipIf(server.browser !== 'chromium')('The first touch on a control', () => {
	it('adds no style sheet, because the rule is in the page before', async () => {
		await render(PressPartsTest, { group: 'buttons' });
		const button = document.querySelector<HTMLElement>('[data-testid="button"]')!;
		button.scrollIntoView({ block: 'center' });
		await wait(100);

		const added: Node[] = [];
		const watch = new MutationObserver((records) => {
			for (const record of records) added.push(...record.addedNodes);
		});
		watch.observe(document.documentElement, { childList: true, subtree: true });
		const sheets = () => document.styleSheets.length + document.adoptedStyleSheets.length;
		const before = sheets();

		const finger = createFinger();
		await finger.down(button);
		expect(getComputedStyle(button).touchAction).toBe('manipulation');
		await finger.up();
		await wait(50);
		watch.disconnect();

		expect(sheets()).toBe(before);
		expect(added.filter((node) => node.nodeName === 'STYLE' || node.nodeName === 'LINK')).toEqual(
			[]
		);
	});
});
