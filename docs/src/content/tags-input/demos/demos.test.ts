import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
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
const names = () => tags().map((tag) => tag.textContent!.trim());
const cross = (tag: Element) => tag.querySelector('button')!;
const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
const height = (selector: string) => rect(selector).height;

type Area = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** What the user reads of a tag: its text, cut where the box of the name ends. */
function nameArea(tag: Element): Area {
	const name = tag.querySelector('span')!;
	const range = document.createRange();
	range.selectNodeContents(name);
	const text = range.getBoundingClientRect();
	const box = name.getBoundingClientRect();
	return {
		left: Math.max(text.left, box.left),
		right: Math.min(text.right, box.right),
		top: text.top,
		bottom: text.bottom
	};
}

/** The area that takes a tap for a button: its `::after` box, which can be larger than the button. */
function hitArea(button: Element): Area {
	const box = button.getBoundingClientRect();
	const after = getComputedStyle(button, '::after');
	return {
		left: box.left + parseFloat(after.left),
		top: box.top + parseFloat(after.top),
		right: box.right - parseFloat(after.right),
		bottom: box.bottom - parseFloat(after.bottom)
	};
}

/** Areas that only touch do not overlap. */
const overlap = (a: Area, b: Area) =>
	a.left < b.right - 0.5 &&
	b.left < a.right - 0.5 &&
	a.top < b.bottom - 0.5 &&
	b.top < a.bottom - 0.5;

const buttonAt = (x: number, y: number) =>
	document.elementFromPoint(x, y)?.closest('button') ?? null;

/** A click at a point of the page. The point has to be in `element`, or in its `::after` box. */
async function tapAt(element: Element, x: number, y: number) {
	const box = element.getBoundingClientRect();
	await userEvent.click(element, { position: { x: x - box.left, y: y - box.top } });
}

/** A short name, a normal one and a long one, on more than one row. */
const demos = [
	['hero', Hero, 'ui,accessibility,a very long label that cannot stay on one row of a phone,'],
	['suggestions', Suggestions, 'ui,accessibility,a very long topic that cannot stay on one row,'],
	['validation', Validation, 'a@b.co,grace.hopper.of.the.united.states.navy@example.com,']
] as const;

async function renderWith(Demo: (typeof demos)[number][1], text: string) {
	await render(Demo);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	await userEvent.type(field(), text);
	field().blur();
	// The list of the suggestions covers the tags while it is open.
	await expect.poll(() => document.querySelector('[role="listbox"]')).toBeNull();
	await expect.poll(() => document.querySelector('[data-entering]')).toBeNull();
	document
		.querySelector('[data-tags-input-control]')!
		.scrollIntoView({ block: 'center', behavior: 'instant' });
}

describe.runIf(chromium)('TagsInput demos on a phone', () => {
	it.each(demos)('%s: a tap on the name keeps the tag', async (_, Demo, text) => {
		await renderWith(Demo, text);
		const before = names();
		for (const tag of tags()) {
			const box = tag.getBoundingClientRect();
			const name = nameArea(tag);
			const y = box.top + box.height / 2;
			const middle = box.left + box.width / 2;
			// The text from end to end, and the middle of the tag with room for a finger that is not exact.
			const points = [name.left + 1, (name.left + name.right) / 2, name.right - 1];
			if (name.right - name.left < 24) points.push(middle, middle + 6);
			for (const x of points) expect(buttonAt(x, y), tag.textContent!).toBeNull();
			// The point of the text that is nearest to the cross.
			await tapAt(tag, name.right - 1, y);
			field().blur();
		}
		expect(names()).toEqual(before);
	});

	it.each(demos)('%s: a tap on a cross removes that tag only', async (_, Demo, text) => {
		await renderWith(Demo, text);
		// The cross that the user sees, and the room under it and after it that is not in the tag.
		const taps = [
			(button: DOMRect) => [button.left + button.width / 2, button.top + button.height / 2],
			(button: DOMRect) => [button.left + button.width / 2, button.bottom + 3],
			(button: DOMRect) => [button.right + 3, button.top + button.height / 2]
		];
		for (const [index, point] of taps.entries()) {
			const tag = tags()[index === 0 ? 1 : 0];
			const left = names().filter((name) => name !== tag.textContent!.trim());
			const [x, y] = point(cross(tag).getBoundingClientRect());
			await tapAt(cross(tag), x, y);
			await expect.poll(names).toEqual(left);
			field().blur();
		}
	});

	it.each(demos)('%s: the touch areas are large and apart', async (_, Demo, text) => {
		await renderWith(Demo, text);
		const all = tags();
		expect(new Set(all.map((tag) => tag.offsetTop)).size).toBeGreaterThan(1);
		const areas = all.map((tag) => hitArea(cross(tag)));
		const clear = document.querySelector('[data-tags-input-clear]');
		for (const [index, area] of areas.entries()) {
			const label = all[index].textContent!;
			expect(area.right - area.left, label).toBeGreaterThanOrEqual(32);
			expect(area.bottom - area.top, label).toBeGreaterThanOrEqual(36);
			expect(overlap(area, nameArea(all[index])), label).toBe(false);
			for (const [other, tag] of all.entries()) {
				if (other === index) continue;
				expect(overlap(area, tag.getBoundingClientRect()), label).toBe(false);
				expect(overlap(area, areas[other]), label).toBe(false);
			}
			if (clear) expect(overlap(area, hitArea(clear)), label).toBe(false);
		}
	});

	it.each(demos)('%s: a tag is as compact as its text', async (_, Demo, text) => {
		await renderWith(Demo, text);
		const control = rect('[data-tags-input-control]');
		const all = tags().map((tag) => ({
			box: tag.getBoundingClientRect(),
			name: nameArea(tag),
			icon: tag.querySelector('svg')!.getBoundingClientRect(),
			label: tag.textContent!
		}));
		// The field has one border pixel.
		const padding = all[0].box.top - control.top - 1;
		for (const [index, { box, name, icon, label }] of all.entries()) {
			expect(box.height, label).toBeGreaterThanOrEqual(28);
			expect(box.height, label).toBeLessThanOrEqual(32);
			// A short name has a minimum width, thus it has more room.
			if (name.right - name.left >= 28) {
				const before = name.left - box.left;
				// The cross fills the middle half of its icon.
				const after = icon.left + icon.width / 4 - name.right;
				expect(Math.abs(before - after), label).toBeLessThanOrEqual(2);
				expect(box.width - (name.right - name.left), label).toBeLessThanOrEqual(40);
			}
			const next = all[index + 1];
			if (!next) continue;
			if (next.box.top === box.top) {
				expect(next.box.left - box.right, label).toBeLessThanOrEqual(padding);
			} else {
				expect(next.box.top - box.bottom, label).toBeLessThanOrEqual(padding + 2);
			}
		}
	});

	it.each(demos)('%s: the field is comfortable for a finger', async (_, Demo) => {
		await render(Demo);
		expect(height('[data-tags-input-control]')).toBe(44);
		for (const tag of tags().reverse()) await userEvent.click(cross(tag));
		await expect.poll(() => tags().length).toBe(0);
		expect(height('[data-tags-input-control]')).toBe(44);
		// iOS zooms the page into a field with a smaller text.
		expect(parseFloat(getComputedStyle(field()).fontSize)).toBeGreaterThanOrEqual(16);
	});

	it('suggestions: the text field shows all of its placeholder beside the tags', async () => {
		// The width of the field on a 390px phone. With these tags the text field gets the rest of a row.
		document.body.style.width = '298px';
		onTestFinished(() => void (document.body.style.width = ''));
		await renderWith(Suggestions, 'Design,Documentation,Performance,');
		const style = getComputedStyle(field());
		const pen = document.createElement('canvas').getContext('2d')!;
		pen.font = `${style.fontSize} ${style.fontFamily}`;
		const room = field().clientWidth - parseFloat(style.paddingLeft) * 2;
		expect(room).toBeGreaterThanOrEqual(pen.measureText(field().placeholder).width);
	});

	it('validation: an edit does not change the height of the field', async () => {
		await render(Validation);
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
