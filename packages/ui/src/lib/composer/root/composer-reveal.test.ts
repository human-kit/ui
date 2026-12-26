import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, imageFile, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from './composer-test.svelte';

const HEIGHT = 300;
let cleanup: (() => void)[] = [];

/** A composer in the middle of an area that scrolls. `count` is its line of tools, below the text. */
async function setup({ area = 'box', tools = 40, props = {} } = {}) {
	const style = document.createElement('style');
	style.textContent = `
		[data-testid=root] { margin-top: 200px; margin-bottom: 2000px; display: flow-root; }
		[data-testid=root] p { margin: 0; height: 20px; line-height: 20px; }
		[data-testid=count] { display: block; height: ${tools}px; }`;
	document.head.append(style);
	const result = await setupComposer(ComposerTest, { toolbar: false, ...props });
	const { container } = result.screen;
	if (area === 'box') Object.assign(container.style, { height: `${HEIGHT}px`, overflowY: 'auto' });
	cleanup.push(() => (style.remove(), container.removeAttribute('style'), scrollTo(0, 0)));
	const box = area === 'box' ? container : document.scrollingElement!;
	const edge = () =>
		area === 'box' ? container.getBoundingClientRect().top + HEIGHT : window.innerHeight;
	/** How far the end of the composer is below the edge of the area. */
	const hidden = () => Math.round(byTestId('root').getBoundingClientRect().bottom - edge()) + 0;
	const caretHidden = () => Math.round(result.composer.caretRect()!.bottom - edge());
	const lines = async (count: number) => {
		for (let i = 0; i < count; i++) await userEvent.keyboard('a{Enter}');
	};
	result.composer.focus();
	return { ...result, box, hidden, caretHidden, lines };
}

afterEach(() => {
	for (const run of cleanup) run();
	cleanup = [];
	vi.restoreAllMocks();
});

describe('the line of tools below the text', () => {
	it.each(['box', 'page'])('stays visible while the text grows (%s)', async (area) => {
		const { box, hidden, caretHidden, lines } = await setup({ area });
		await lines(area === 'box' ? 9 : Math.ceil(window.innerHeight / 20) - 6);
		expect(box.scrollTop).toBeGreaterThan(0);
		// The smallest scroll: the end is at the edge.
		expect(hidden()).toBe(0);
		expect(caretHidden()).toBeLessThanOrEqual(0);
	});

	it('does not scroll when all is visible', async () => {
		const { box, lines } = await setup();
		await lines(1);
		expect(box.scrollTop).toBe(0);
	});

	it('lets the caret win when both do not fit', async () => {
		const { hidden, caretHidden, composer, box, lines } = await setup({ tools: 290 });
		await lines(4);
		expect(hidden()).toBeGreaterThan(0);
		expect(caretHidden()).toBeLessThanOrEqual(0);
		expect(composer.caretRect()!.top).toBeGreaterThanOrEqual(box.getBoundingClientRect().top - 1);
	});

	it('stays visible after images are added', async () => {
		const upload = () => new Promise<string>(() => {});
		const { hidden, composer, lines } = await setup({ props: { upload } });
		await lines(3);
		composer.uploadFiles(['a', 'b', 'c', 'd'].map((name) => imageFile(`${name}.png`)));
		await expect.poll(() => document.querySelectorAll('[data-testid=attachment]').length).toBe(4);
		await expect.poll(hidden).toBe(0);
	});

	it('does not scroll back when the user scrolled away and only selects or gets a new value', async () => {
		const { box, composer, screen, lines } = await setup();
		await lines(9);
		box.scrollTop = 0;
		composer.view!.dispatch(composer.view!.state.tr.setSelection(composer.view!.state.selection));
		await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
		box.scrollTop = 0;
		await screen.rerender({ value: textDoc('new') });
		await expect.poll(() => composer.text).toBe('new');
		expect(box.scrollTop).toBe(0);
	});

	it('does not scroll the page when the editor has no focus', async () => {
		const { box, composer } = await setup();
		(document.activeElement as HTMLElement).blur();
		const { view } = composer;
		for (let i = 0; i < 9; i++) view!.dispatch(view!.state.tr.split(1).scrollIntoView());
		box.scrollTop = 0;
		view!.dispatch(view!.state.tr.insertText('a', 1));
		expect(box.scrollTop).toBe(0);
	});
});

describe('when an on-screen keyboard opens', () => {
	function resizeViewport(height: number) {
		vi.spyOn(window.visualViewport!, 'height', 'get').mockReturnValue(height);
		window.visualViewport!.dispatchEvent(new Event('resize'));
	}

	it('shows the line of tools once, and lets the user scroll after that', async () => {
		const { box, lines } = await setup({ area: 'page' });
		await lines(3);
		const end = () => Math.round(byTestId('root').getBoundingClientRect().bottom);
		const open = end() - 20;
		expect(box.scrollTop).toBe(0);
		resizeViewport(open);
		expect(end()).toBe(open);

		box.scrollTop = 0;
		// The bar of the browser comes back.
		resizeViewport(open - 50);
		expect(box.scrollTop).toBe(0);

		resizeViewport(window.innerHeight);
		resizeViewport(open);
		expect(end()).toBe(open);
	});

	it('does nothing for the bar of the browser, or with no focus', async () => {
		const { box, hidden, lines } = await setup({ area: 'page' });
		await lines(Math.ceil(window.innerHeight / 20) - 6);
		expect(hidden()).toBe(0);
		const before = box.scrollTop;
		resizeViewport(window.innerHeight - 60);
		expect(box.scrollTop).toBe(before);
		(document.activeElement as HTMLElement).blur();
		resizeViewport(window.innerHeight - 200);
		expect(box.scrollTop).toBe(before);
	});
});
