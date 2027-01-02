import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, page, server, userEvent } from 'vitest/browser';
import ComboBoxTags from './combobox/demos/tags.svelte';
import Hero from './tags-input/demos/hero.svelte';
import Suggestions from './tags-input/demos/suggestions.svelte';
import Validation from './tags-input/demos/validation.svelte';
import '../app.css';

// The demos of a field with tags, of `TagsInput` and of `ComboBox`, on a touch screen. They share
// their classes (`tagField` of demo-classes.ts). This test compares what a finger gets in each one,
// so that none goes its own way. Only Chromium can emulate a touch screen here.

const chromium = server.browser === 'chromium';

/** The types of the docs app do not have `send`: only the config of the library loads them. */
const emulateTouch = (enabled: boolean) =>
	(cdp() as unknown as { send: (method: string, params: object) => Promise<void> }).send(
		'Emulation.setTouchEmulationEnabled',
		{ enabled }
	);

/**
 * `app.css` gives each input 16px on a touch screen, whatever its classes say. A reader of a demo
 * does not have that rule, thus it goes away here: the text size is the one of the demo.
 */
function removeInputFloor(rules: CSSRuleList, parent: CSSStyleSheet | CSSGroupingRule): number {
	let removed = 0;
	for (let index = rules.length - 1; index >= 0; index--) {
		const rule = rules[index];
		if (rule instanceof CSSStyleRule) {
			if (rule.selectorText.startsWith('input, select, textarea')) {
				parent.deleteRule(index);
				removed++;
			}
		} else if (rule instanceof CSSGroupingRule) {
			removed += removeInputFloor(rule.cssRules, rule);
		}
	}
	return removed;
}

beforeAll(async () => {
	if (!chromium) return;
	await page.viewport(390, 800);
	await emulateTouch(true);
	let removed = 0;
	for (const sheet of document.styleSheets) removed += removeInputFloor(sheet.cssRules, sheet);
	expect(removed).toBeGreaterThan(0);
});
afterAll(async () => {
	if (!chromium) return;
	await emulateTouch(false);
});

const TAG = '[data-tags-input-tag], [data-tag-id]';
const tags = () => [...document.querySelectorAll<HTMLElement>(TAG)];
const names = () => tags().map((tag) => tag.textContent!.trim());
const cross = (tag: Element) => tag.querySelector('button')!;
const rect = (element: Element) => element.getBoundingClientRect();
const round = (value: number) => Math.round(value * 10) / 10;
const textField = () => document.querySelector<HTMLInputElement>('input')!;
const listbox = () => document.querySelector('[role="listbox"]');
const option = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
		(element) => element.textContent!.trim() === name
	)!;
const trigger = () => document.querySelector<HTMLElement>('[aria-label="Show options"]')!;

/** The bordered box of the field. */
const box = () =>
	document.querySelector('[data-tags-input-control]') ?? textField().parentElement!.parentElement!;

async function closeList() {
	if (listbox()) await userEvent.keyboard('{Escape}');
	await expect.poll(listbox).toBeNull();
	(document.activeElement as HTMLElement | null)?.blur();
}

async function settled() {
	await expect.poll(() => document.querySelector('[data-entering], [data-exiting]')).toBeNull();
	box().scrollIntoView({ block: 'center', behavior: 'instant' });
}

async function addTyped(...texts: string[]) {
	for (const text of texts) {
		await userEvent.type(textField(), `${text},`);
		await closeList();
	}
	await settled();
}

async function addOptions(...options: string[]) {
	await userEvent.click(trigger());
	for (const name of options) await userEvent.click(option(name));
	await closeList();
	await settled();
}

async function removeAll() {
	while (tags().length > 0) {
		const count = tags().length;
		await userEvent.click(cross(tags()[0]));
		await expect.poll(() => tags().length).toBe(count - 1);
	}
	await closeList();
	await settled();
}

/** What a finger and the eye get, from an empty field to one with a tag. */
async function measure() {
	await removeAll();
	const emptyHeight = round(rect(box()).height);
	if (document.querySelector('[data-tags-input-control]')) {
		// An address, which also passes the check of the validation demo.
		await addTyped('a@b.co');
	} else {
		await addOptions('Apple');
	}

	const tag = tags()[0];
	const name = rect(tag.querySelector('span')!);
	const button = cross(tag);
	const after = getComputedStyle(button, '::after');
	const icon = rect(button.querySelector('svg')!);
	// The parts that list the tags have no box of their own: the gaps are of the row around them.
	let row = tag.parentElement!;
	while (getComputedStyle(row).display === 'contents') row = row.parentElement!;
	const input = textField();

	return {
		field: {
			emptyHeight,
			height: round(rect(box()).height),
			roomAtStart: round(rect(tag).left - rect(box()).left),
			roomAbove: round(rect(tag).top - rect(box()).top),
			columnGap: getComputedStyle(row).columnGap,
			rowGap: getComputedStyle(row).rowGap
		},
		tag: {
			height: round(rect(tag).height),
			fontSize: getComputedStyle(tag).fontSize,
			beforeName: round(name.left - rect(tag).left),
			nameMinWidth: getComputedStyle(tag.querySelector('span')!).minWidth,
			nameToCross: round(rect(button).left - name.right),
			afterCross: round(rect(tag).right - rect(button).right)
		},
		cross: {
			width: round(rect(button).width),
			height: round(rect(button).height),
			icon: round(icon.width),
			opacity: getComputedStyle(button).opacity,
			// How far the area for a finger goes from the button.
			touch: [after.top, after.right, after.bottom, after.left].join(' ')
		},
		input: {
			fontSize: getComputedStyle(input).fontSize,
			height: round(rect(input).height)
		}
	};
}

describe.runIf(chromium)('the fields with tags on a touch screen', () => {
	it('look and feel the same in the demos of TagsInput and of ComboBox', async () => {
		const demos = { Hero, Suggestions, Validation, ComboBoxTags };
		const measured: Record<string, Awaited<ReturnType<typeof measure>>> = {};
		for (const [name, Demo] of Object.entries(demos)) {
			const screen = await render(Demo);
			expect(matchMedia('(pointer: coarse)').matches).toBe(true);
			measured[name] = await measure();
			await screen.unmount();
		}
		expect(measured).toEqual(Object.fromEntries(Object.keys(demos).map((n) => [n, measured.Hero])));
	});

	it('ComboBox: the trigger keeps its whole box while the tags fill the rows', async () => {
		await render(ComboBoxTags);
		await addOptions('Apple', 'Banana', 'Cherry', 'Grape', 'Mango', 'Orange');
		const field = rect(box());
		const button = rect(trigger());
		expect(button.right).toBeLessThan(field.right);
		expect(button.width).toBeGreaterThanOrEqual(32);
		for (const x of [button.left + 0.5, button.right - 0.5]) {
			for (const y of [button.top + 0.5, button.top + button.height / 2, button.bottom - 0.5]) {
				expect(document.elementFromPoint(x, y)?.closest('button')).toBe(trigger());
			}
		}
		// Nor does a tag go under it.
		for (const tag of tags()) expect(rect(tag).right).toBeLessThanOrEqual(button.left);
	});

	it.each(['closed', 'open'])(
		'ComboBox, list %s: a tap on a name keeps the tag, and one on its cross removes it only',
		async (list) => {
			await render(ComboBoxTags);
			await addOptions('Apple', 'Banana', 'Cherry', 'Mango');
			if (list === 'open') {
				await userEvent.click(trigger());
				await expect.poll(listbox).not.toBeNull();
				box().scrollIntoView({ block: 'start', behavior: 'instant' });
			}
			const before = names();
			for (const tag of tags()) {
				const area = rect(tag);
				const name = rect(tag.querySelector('span')!);
				const y = area.top + area.height / 2;
				// The name from end to end, and the middle of the tag with room for an inexact finger.
				for (const x of [name.left + 1, name.right - 1, area.left + area.width / 2 + 6]) {
					expect(document.elementFromPoint(x, y)?.closest('button'), tag.textContent!).toBeNull();
				}
				await userEvent.click(tag, {
					position: { x: name.right - 1 - area.left, y: y - area.top }
				});
			}
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(names()).toEqual(before);

			// The cross that the user sees, and the room under it and after it that is not in the tag.
			const points = [
				(area: DOMRect) => [area.width / 2, area.height / 2],
				(area: DOMRect) => [area.width / 2, area.height + 3],
				(area: DOMRect) => [area.width + 3, area.height / 2]
			];
			for (const point of points) {
				const tag = tags()[1] ?? tags()[0];
				const left = names().filter((name) => name !== tag.textContent!.trim());
				const [x, y] = point(rect(cross(tag)));
				await userEvent.click(cross(tag), { position: { x, y } });
				await expect.poll(names).toEqual(left);
				await expect.poll(() => document.querySelector('[data-exiting]')).toBeNull();
			}
		}
	);
});
