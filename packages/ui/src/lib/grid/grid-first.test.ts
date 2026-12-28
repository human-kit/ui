import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Test from './grid-first-test.svelte';
import Percent from './grid-percent-test.svelte';

const styles: HTMLStyleElement[] = [];
afterEach(() => styles.splice(0).forEach((style) => style.remove()));
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

describe('Grid looks and the parts of a section row', () => {
	it('lets a class in a layer change the look of a cell', async () => {
		const style = document.createElement('style');
		style.textContent =
			'@layer theme, base, components, utilities;@layer utilities{.wide-pad{padding-inline:24px;overflow:visible}.many{background:rgb(1,2,3)}}';
		document.head.append(style);
		styles.push(style);
		const { container } = render(Test);
		const cell = container.querySelector<HTMLElement>('[data-key="2"] .wide-pad')!;
		expect(getComputedStyle(cell).paddingLeft).toBe('24px');
		expect(getComputedStyle(cell).overflow).toBe('visible');
		expect(getComputedStyle(cell).position).toBe('absolute');
		expect(getComputedStyle(cell.parentElement!).backgroundColor).toBe('rgb(1, 2, 3)');
		const plain = container.querySelector<HTMLElement>('[data-key="2"] [data-column="qty"]')!;
		expect(getComputedStyle(plain).paddingLeft).toBe('8px');
	});

	it('moves a part of a section row with the columns and keeps the rest in view', async () => {
		const { container } = render(Test);
		await expect.poll(() => container.querySelector('[data-total]')).toBeTruthy();
		const root = container.querySelector<HTMLElement>('[role="grid"]')!;
		const left = (selector: string) =>
			container.querySelector(selector)!.getBoundingClientRect().left;
		const at = (selector: string) => left(selector) - root.getBoundingClientRect().left;
		const label = at('[data-label]');
		const stays = at('[data-stays]');
		const cell = '[data-key="1"] [data-column="qty"]';
		expect(at('[data-total]')).toBe(at(cell));
		root.scrollLeft = 90;
		await frame();
		await frame();
		expect(at('[data-label]')).toBe(label);
		expect(at('[data-stays]')).toBe(stays);
		expect(at('[data-total]')).toBe(110);
		expect(at('[data-total]')).toBe(at(cell));
	});

	it('changes the class of a cell with its row and with the state that the column reads', async () => {
		const { container, rerender } = render(Test);
		const cell = (key: number) =>
			container.querySelector(`[data-key="${key}"] [data-column="qty"]`)!.className;
		expect(cell(2)).toBe('hkg-c high top');
		expect(cell(1)).toBe('hkg-c');
		await rerender({ limit: 2 });
		await expect.poll(() => cell(1)).toBe('hkg-c high top');
		await rerender({ limit: 20 });
		await expect.poll(() => [cell(1), cell(2)]).toEqual(['hkg-c', 'hkg-c']);
	});

	it('adds a class and a style of the row to the ones of the grid', async () => {
		const { container, rerender } = render(Test);
		const row = container.querySelector<HTMLElement>('[data-key="2"]')!;
		const place = row.style.transform;
		expect(place).not.toBe('');
		expect(row.className).toContain('hkg-r');
		expect(row.className).toContain('full');
		expect(row.style.getPropertyValue('--tone').trim()).toBe('red');
		await rerender({ limit: 20 });
		await expect.poll(() => row.className).not.toContain('full');
		expect(row.style.getPropertyValue('--tone')).toBe('');
		expect(row.style.transform).toBe(place);
	});

	it('changes one text and keeps the others of the language', () => {
		const { container } = render(Test);
		const labels = [...container.querySelectorAll('[role="checkbox"]')].map((box) =>
			box.getAttribute('aria-label')
		);
		expect(labels).toEqual(['Select all rows', 'Pick Pear <b>', 'Pick Fig']);
	});

	it('tells a sort of the application in a header with no sort button', () => {
		const { container } = render(Test);
		const header = container.querySelector('[role="columnheader"][data-column="name"]')!;
		expect(header.getAttribute('aria-sort')).toBe('none');
	});
});

describe('Grid widths in percent', () => {
	const widths = async (width: number) => {
		const { container, unmount } = render(Percent, { width });
		await frame();
		const all = [...container.querySelectorAll<HTMLElement>('[role="columnheader"]')].map((cell) =>
			Math.round(cell.getBoundingClientRect().width)
		);
		unmount();
		return all;
	};

	it('gives a part of the grid while there is room, and shrinks to the minimum after that', async () => {
		expect(await widths(1000)).toEqual([200, 400, 400]);
		expect(await widths(600)).toEqual([200, 240, 160]);
		expect(await widths(500)).toEqual([200, 140, 160]);
		expect(await widths(400)).toEqual([200, 100, 160]);
	});

	it.each([
		['the content that the application draws in the handle', '[data-line] i'],
		['the border of the header', '[data-column="code"]']
	])('changes a width from %s', async (_, selector) => {
		const { container } = render(Percent, { width: 1000 });
		const header = container.querySelector<HTMLElement>('[data-column="code"]')!;
		header.style.borderInlineEnd = '1px solid';
		const line = container.querySelector<HTMLElement>(selector)!;
		const edge = header.getBoundingClientRect();
		const at = { left: edge.right - 0.5, top: edge.top };
		const send = (type: string, target: EventTarget, x: number) =>
			target.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerId: 1,
					isPrimary: true,
					button: 0,
					buttons: type === 'pointerup' ? 0 : 1,
					clientX: at.left + x,
					clientY: at.top + 4
				})
			);
		send('pointerdown', line, 0);
		send('pointermove', line, 50);
		await frame();
		send('pointerup', line, 50);
		await expect.poll(() => header.offsetWidth).toBe(250);
	});
});
