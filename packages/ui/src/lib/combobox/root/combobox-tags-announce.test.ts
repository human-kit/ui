import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Fixture from './combobox-tags-announce-test.svelte';

// A removed tag is announced one time, and the status of the results says nothing on top of it.

const LIVE = '[aria-live], [role="status"]';

const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]')!;
const listbox = () => document.querySelector('[role="listbox"]');
const tags = () =>
	[...document.querySelectorAll('[data-tag-id] span')].map((tag) => tag.textContent);
const cross = (label: string) =>
	document.querySelector<HTMLButtonElement>(`[data-tag-id] [aria-label="Remove ${label}"]`)!;
const option = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
		(element) => element.textContent!.trim() === name
	)!;

let stop = () => {};
afterEach(() => stop());

/** Each text that a live region gets from now on: what a screen reader has to say. */
function listen(): string[] {
	const heard: string[] = [];
	const observer = new MutationObserver((records) => {
		const regions = new Set<Element>();
		for (const { target } of records) {
			const element = target instanceof Element ? target : target.parentElement;
			const region = element?.closest(LIVE);
			if (region) regions.add(region);
		}
		for (const region of regions) {
			const text = region.textContent!.trim();
			if (text) heard.push(text);
		}
	});
	observer.observe(document.body, { subtree: true, childList: true, characterData: true });
	stop = () => observer.disconnect();
	return heard;
}

/** Long enough for the announcer, which waits before the first message of a page. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

async function open() {
	const trigger = [...document.querySelectorAll('button')].find(
		(b) => b.textContent!.trim() === '▼'
	);
	await userEvent.click(trigger!);
	await expect.poll(listbox).not.toBeNull();
}

/** Renders the field and selects `Apple` and `Banana` in the list, thus the tags have labels. */
async function mount(props: Record<string, unknown> = {}, list: 'open' | 'closed' = 'closed') {
	await render(Fixture, { props });
	await expect.poll(input).not.toBeNull();
	if (props.refuses !== 'controlled') {
		await open();
		await userEvent.click(option('Apple'));
		await userEvent.click(option('Banana'));
		await userEvent.keyboard('{Escape}');
		await expect.poll(listbox).toBeNull();
		await expect.poll(tags).toEqual(['Apple', 'Banana']);
	}
	input().focus();
	if (list === 'open') {
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(listbox).not.toBeNull();
	}
	await settle();
}

const ways: [
	name: string,
	list: 'open' | 'closed',
	remove: () => Promise<void>,
	removed: string
][] = [
	['Backspace on a tag', 'closed', () => userEvent.keyboard('{ArrowLeft}{Backspace}'), 'Banana'],
	['Delete on a tag', 'closed', () => userEvent.keyboard('{ArrowLeft>2}{Delete}'), 'Apple'],
	['Backspace in an empty field', 'closed', () => userEvent.keyboard('{Backspace}'), 'Banana'],
	['the cross', 'closed', () => userEvent.click(cross('Apple')), 'Apple'],
	['Backspace in an empty field', 'open', () => userEvent.keyboard('{Backspace}'), 'Banana'],
	['the cross', 'open', () => userEvent.click(cross('Apple')), 'Apple']
];

describe('ComboBox says which tag it removed', () => {
	it.each(ways)('by %s, with the list %s', async (_, list, remove, removed) => {
		await mount({}, list);
		const heard = listen();
		await remove();
		await expect.poll(() => tags()).not.toContain(removed);
		await settle();
		expect(heard).toEqual([`${removed} removed`]);
	});

	it('in the language of LocaleProvider', async () => {
		await mount({ locale: 'es-CO' });
		const heard = listen();
		await userEvent.keyboard('{Backspace}');
		await expect.poll(() => heard).toEqual(['Banana quitada']);
	});

	it.each(['open', 'closed'] as const)(
		'and nothing more when the parent hides the selected items, list %s',
		async (list) => {
			await mount({ hideSelected: true }, list);
			const heard = listen();
			await userEvent.keyboard('{Backspace}');
			await expect.poll(tags).toEqual(['Apple']);
			await settle();
			expect(heard).toEqual(['Banana removed']);
		}
	);

	it('by the cross, also while the parent hides the selected items of an open list', async () => {
		await mount({ hideSelected: true }, 'open');
		const heard = listen();
		await userEvent.click(cross('Apple'));
		await expect.poll(tags).toEqual(['Banana']);
		await settle();
		expect(heard).toEqual(['Apple removed']);
	});

	it('and the status speaks again at the next change of the user', async () => {
		await mount({ hideSelected: true }, 'open');
		await userEvent.keyboard('{Backspace}');
		await expect.poll(tags).toEqual(['Apple']);
		await settle();
		const heard = listen();
		await userEvent.keyboard('cher');
		await expect.poll(() => heard).toContain('1 result available');
	});

	it('and the status does not say the same count again after it', async () => {
		await mount({}, 'open');
		await userEvent.keyboard('{Backspace}');
		await settle();
		const heard = listen();
		await userEvent.click(option('Cherry'));
		await expect.poll(tags).toEqual(['Apple', 'Cherry']);
		await settle();
		expect(heard).toEqual([]);
	});

	describe.each(['revert', 'controlled'] as const)(
		'and nothing when the parent refuses (%s)',
		(refuses) => {
			const names = refuses === 'controlled' ? ['apple', 'banana'] : ['Apple', 'Banana'];

			it.each([
				['Backspace on a tag', () => userEvent.keyboard('{ArrowLeft}{Backspace}')],
				['Backspace in an empty field', () => userEvent.keyboard('{Backspace}')],
				['the cross', () => userEvent.click(cross(names[0]))]
			])('by %s', async (_, remove) => {
				await mount({ refuses });
				await expect.poll(tags).toEqual(names);
				const heard = listen();
				await remove();
				await settle();
				// The tags stay, with the labels that they had.
				expect(tags()).toEqual(names);
				expect(heard).toEqual([]);
			});
		}
	);
});
