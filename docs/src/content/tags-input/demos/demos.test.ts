import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, page, server, userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
import Suggestions from './suggestions.svelte';
import Validation from './validation.svelte';
import '../../../app.css';

// The demos of the TagsInput page on a phone. Only Chromium can emulate a touch screen here.

const chromium = server.browser === 'chromium';

/** The types of the docs app do not have `send`: only the config of the library loads them. */
const emulateTouch = (enabled: boolean) =>
	(cdp() as unknown as { send: (method: string, params: object) => Promise<void> }).send(
		'Emulation.setTouchEmulationEnabled',
		{ enabled }
	);

beforeAll(async () => {
	if (!chromium) return;
	await page.viewport(390, 800);
	await emulateTouch(true);
});
afterAll(async () => {
	if (!chromium) return;
	await emulateTouch(false);
});

const field = () => document.querySelector<HTMLInputElement>('[data-tags-input-input]')!;
const tags = () => [...document.querySelectorAll<HTMLElement>('[data-tags-input-tag]')];
const height = (selector: string) =>
	document.querySelector(selector)!.getBoundingClientRect().height;

/** The pixels in a row or a column through the center of `button` that a tap gives to it. */
function targetSize(button: Element, axis: 'x' | 'y'): number {
	const box = button.getBoundingClientRect();
	let size = 0;
	for (let offset = -40; offset <= 40; offset++) {
		const x = box.left + box.width / 2 + (axis === 'x' ? offset : 0);
		const y = box.top + box.height / 2 + (axis === 'y' ? offset : 0);
		if (document.elementFromPoint(x, y)?.closest('button') === button) size++;
	}
	return size;
}

describe.runIf(chromium)('TagsInput demos on a phone', () => {
	it.each([
		['hero', Hero, 'ui,js,i,'],
		['suggestions', Suggestions, 'ui,js,i,'],
		['validation', Validation, 'a@b.co,']
	])('%s: a tap on the middle of a short tag does not remove it', async (_, Demo, text) => {
		render(Demo);
		expect(matchMedia('(pointer: coarse)').matches).toBe(true);
		await userEvent.type(field(), text);
		field().blur();
		// The list of the suggestions covers the tags while it is open.
		await expect.poll(() => document.querySelector('[role="listbox"]')).toBeNull();
		await expect.poll(() => document.querySelector('[data-entering]')).toBeNull();
		for (const tag of tags()) {
			tag.scrollIntoView({ block: 'center' });
			const box = tag.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			const target = document.elementFromPoint(x, y)!;
			expect(target.closest('button'), tag.textContent!).toBeNull();
			const button = tag.querySelector('button')!;
			// The room between the middle of the tag and the target, for a finger that is not exact.
			expect(document.elementFromPoint(x + 6, y)!.closest('button'), tag.textContent!).toBeNull();
			expect(targetSize(button, 'x')).toBeGreaterThanOrEqual(24);
			expect(targetSize(button, 'y')).toBeGreaterThanOrEqual(24);
		}
	});

	it('validation: an edit does not change the height of the field', async () => {
		render(Validation);
		const control = '[data-tags-input-control]';
		const before = { control: height(control), tag: height('[data-tags-input-tag]') };
		await userEvent.dblClick(tags()[0], { position: { x: 10, y: 10 } });
		await expect.poll(() => document.querySelector('[data-tags-input-edit]')).not.toBeNull();
		expect({ control: height(control), tag: height('[data-tags-input-tag]') }).toEqual(before);
		// iOS zooms the page into a field with a smaller text.
		const edit = document.querySelector('[data-tags-input-edit]')!;
		expect(parseFloat(getComputedStyle(edit).fontSize)).toBeGreaterThanOrEqual(16);
	});
});
