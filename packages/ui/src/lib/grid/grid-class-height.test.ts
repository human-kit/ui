import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Test from './grid-class-height-test.svelte';

const settle = () => new Promise((r) => setTimeout(r, 60));
const rows = () => document.querySelectorAll('[data-grid-body] [role="row"]').length;
const height = () => document.querySelector<HTMLElement>('.hkg')!.offsetHeight;

describe('Grid height from a class', () => {
	it.each([
		['a height', { class: 'tall' }, 240],
		['a flex item', { class: 'fill', box: 'display:flex;flex-direction:column;height:300px' }, 300],
		['the height of the parent', { class: 'full', box: 'height:320px' }, 320],
		[
			'a class for the look and a style for the height',
			{ class: 'look', style: 'height:200px' },
			200
		],
		[
			'a class for the height and a style for the width',
			{ class: 'tall', style: 'width:400px' },
			240
		]
	])('makes only the rows in view with %s', async (_, props, expected) => {
		render(Test, props);
		await settle();
		expect(height()).toBe(expected);
		expect(rows()).toBeLessThan(20);
	});

	it('takes the width of a flex row with only a height in the style', async () => {
		render(Test, { style: 'height:200px', box: 'display:flex;width:400px' });
		await settle();
		expect(document.querySelector<HTMLElement>('.hkg')!.offsetWidth).toBe(400);
	});

	it.each([
		['no class', {}],
		['a minimum height', { class: 'least' }]
	])('is as tall as its rows with %s', async (_, props) => {
		render(Test, props);
		await settle();
		expect(height()).toBeGreaterThan(300 * 32);
	});

	it('is as tall as its rows up to a maximum height', async () => {
		render(Test, { class: 'limit' });
		await settle();
		expect(height()).toBe(160);
		expect(rows()).toBeLessThan(20);
	});

	it('follows the maximum height of its parent', async () => {
		render(Test, { class: 'own', box: 'max-height:200px' });
		await settle();
		expect(height()).toBe(200);
		expect(rows()).toBeLessThan(20);
	});

	it('takes the height of its place when it shows for the first time', async () => {
		render(Test, { class: 'full', box: 'height:320px;display:none' });
		await settle();
		const box = document.querySelector<HTMLElement>('[data-testid="box"]')!;
		box.style.display = 'block';
		await settle();
		expect(height()).toBe(320);
		expect(rows()).toBeLessThan(20);
	});

	it('is as tall as its rows when it shows for the first time in a place with no height', async () => {
		render(Test, { box: 'display:none' });
		await settle();
		document.querySelector<HTMLElement>('[data-testid="box"]')!.style.display = 'block';
		await settle();
		expect(height()).toBeGreaterThan(300 * 32);
	});

	it('adds no style sheet for one more grid, so that a page with many of them starts fast', async () => {
		render(Test, { class: 'tall' });
		await settle();
		const before = document.adoptedStyleSheets.length;
		const rules = () =>
			document.adoptedStyleSheets.reduce((sum, sheet) => sum + sheet.cssRules.length, 0);
		const first = rules();
		const { container } = render(Test, { class: 'tall' });
		await settle();
		expect(document.adoptedStyleSheets).toHaveLength(before);
		expect(rules()).toBe(first);
		expect(container.querySelector('style')).toBeNull();
	});
});
