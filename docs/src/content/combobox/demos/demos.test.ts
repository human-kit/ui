import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
import Modes from './modes.svelte';
import Tags from './tags.svelte';
import '../../../app.css';

// The demos of the ComboBox page, driven as a user does. The component filters the items and
// shows all of them when the list opens again: a demo that filters a second time with the text
// of the input undoes that, and the only row is then the one that is already selected.

let shield: HTMLElement;

beforeEach(async () => {
	shield = document.createElement('div');
	shield.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 20px; height: 20px';
	document.body.append(shield);
	await userEvent.hover(shield);
});
afterEach(() => shield.remove());

const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]');
const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
const option = (name: string) => options().find((o) => o.textContent?.trim() === name)!;
const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]')!;
const toggle = () => document.querySelector<HTMLElement>('[aria-label="Show options"]')!;

async function pickAndReopen(typed: string, name: string) {
	input().focus();
	await userEvent.keyboard(typed);
	await expect.poll(() => options().length).toBe(1);
	await userEvent.click(option(name));
	await expect.poll(listbox).toBeNull();
	expect(input().value).toBe(name);
	await userEvent.click(toggle());
	await expect.poll(listbox).not.toBeNull();
}

describe('ComboBox demos', () => {
	it('hero: shows all of the countries when it opens again after a selection', async () => {
		await render(Hero);
		await pickAndReopen('sp', 'Spain');
		await expect.poll(() => options().length).toBe(10);
	});

	it('hero: Enter selects the only match', async () => {
		await render(Hero);
		input().focus();
		await userEvent.keyboard('sp');
		await expect.poll(() => option('Spain')?.dataset.focused).toBe('true');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => input().value).toBe('Spain');
	});

	it('hero: the Clear button keeps its space while there is nothing to clear', async () => {
		await render(Hero);
		const clear = () => document.querySelector<HTMLElement>('[aria-label^="Clear"]')!;
		const width = clear().getBoundingClientRect().width;
		expect(width).toBeGreaterThan(0);
		expect(getComputedStyle(clear()).visibility).toBe('hidden');
		input().focus();
		await userEvent.keyboard('s');
		await expect.poll(() => getComputedStyle(clear()).visibility).toBe('visible');
		expect(clear().getBoundingClientRect().width).toBe(width);
	});

	it('hero: the empty text has the place and the size of a row', async () => {
		await render(Hero);
		input().focus();
		await userEvent.keyboard('sp');
		await expect.poll(() => options().length).toBe(1);
		const box = (el: HTMLElement) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return {
				left: range.getBoundingClientRect().left,
				height: el.getBoundingClientRect().height,
				font: getComputedStyle(el).fontSize
			};
		};
		const row = box(options()[0]);
		await userEvent.keyboard('z');
		await expect.poll(() => options()[0]?.textContent?.trim()).toBe('No countries found');
		const empty = box(options()[0]);
		expect(empty.font).toBe(row.font);
		expect(empty.height).toBeCloseTo(row.height, 0);
		expect(empty.left).toBeCloseTo(row.left, 0);
	});

	it('modes: shows all of the countries again, and keeps the name in the other mode', async () => {
		await render(Modes);
		await pickAndReopen('bra', 'Brazil');
		await expect.poll(() => options().length).toBe(7);
		await userEvent.keyboard('{Escape}');
		await expect.poll(listbox).toBeNull();
		await userEvent.click(
			Array.from(document.querySelectorAll('button')).find(
				(b) => b.textContent?.trim() === 'On press'
			)!
		);
		await expect.poll(() => input().value).toBe('Brazil');
	});

	it('tags: the list stays where it is when the first chip comes', async () => {
		await render(Tags);
		await userEvent.click(toggle());
		await expect.poll(() => options().length).toBe(6);
		await expect.poll(() => listbox()!.getBoundingClientRect().top).toBeGreaterThan(0);
		const top = listbox()!.getBoundingClientRect().top;
		await userEvent.click(option('Apple'));
		await expect.poll(() => document.querySelectorAll('[data-tag-id]').length).toBe(1);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(listbox()!.getBoundingClientRect().top).toBe(top);
	});

	it('tags: the remove button has a target of 24 px around a small icon', async () => {
		await render(Tags);
		await userEvent.click(toggle());
		await expect.poll(() => options().length).toBe(6);
		await userEvent.click(option('Apple'));
		await userEvent.click(option('Banana'));
		const remove = () => document.querySelector<HTMLElement>('[data-tag-id] button')!;
		await expect.poll(() => document.querySelectorAll('[data-tag-id]').length).toBe(2);
		const { left, top, width, height } = remove().getBoundingClientRect();
		expect([width, height]).toEqual([14, 14]);
		for (const [x, y] of [
			[-11.5, 0],
			[11.5, 0],
			[0, -11.5],
			[0, 11.5]
		]) {
			const hit = document.elementFromPoint(left + width / 2 + x, top + height / 2 + y);
			expect(hit?.closest('button')).toBe(remove());
		}
	});
});
