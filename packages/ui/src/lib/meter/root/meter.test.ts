import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '../../test-utils/axe.js';
import MeterTest from './meter-test.svelte';

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const attribute = (name: string, id = 'meter') => byTestId(id).getAttribute(name);

describe('Meter.Root', () => {
	it('is a meter with its numbers and its name', async () => {
		const screen = await render(MeterTest);
		expect(attribute('role')).toBe('meter');
		expect(attribute('aria-valuemin')).toBe('0');
		expect(attribute('aria-valuemax')).toBe('100');
		expect(attribute('aria-valuenow')).toBe('31');
		expect(attribute('aria-valuetext')).toBe('31%');
		await expect.element(screen.getByRole('meter', { name: 'Disk in use' })).toBeInTheDocument();
		expect(byTestId('meter').tabIndex).toBe(-1);
		expect(await axeViolations()).toBe('');
	});

	it('follows the value, and holds it in the range', async () => {
		const screen = await render(MeterTest, { value: 150, min: 100, max: 300 });
		expect(attribute('aria-valuenow')).toBe('150');
		expect(attribute('aria-valuetext')).toBe('25%');
		expect(byTestId('indicator').style.width).toBe('25%');
		await screen.rerender({ value: 900 });
		expect(attribute('aria-valuenow')).toBe('300');
		expect(byTestId('indicator').style.width).toBe('100%');
		await screen.rerender({ value: 0 });
		expect(attribute('aria-valuenow')).toBe('100');
	});

	it('always has a number: a value that is none is the start of the range', async () => {
		await render(MeterTest, { value: Number.NaN, min: 5, max: 10 });
		expect(attribute('aria-valuenow')).toBe('5');
		expect(byTestId('indicator').style.width).toBe('0%');
	});

	it('gives the status to every part', async () => {
		const screen = await render(MeterTest, { value: 40, low: 70, high: 90, optimum: 0 });
		const status = () =>
			['meter', 'label', 'value', 'track', 'indicator'].map((id) => attribute('data-status', id));
		expect(new Set(status())).toEqual(new Set(['optimum']));
		await screen.rerender({ value: 80 });
		expect(new Set(status())).toEqual(new Set(['suboptimum']));
		await screen.rerender({ value: 95 });
		expect(new Set(status())).toEqual(new Set(['critical']));
		await screen.rerender({ optimum: 100 });
		expect(new Set(status())).toEqual(new Set(['optimum']));
	});

	it('has no status without low, high and optimum', async () => {
		const screen = await render(MeterTest, { value: 40, segments: 1 });
		const parts = ['meter', 'label', 'value', 'track', 'segment-0'];
		const withStatus = () => parts.filter((id) => byTestId(id).hasAttribute('data-status'));
		expect(withStatus()).toEqual([]);
		await expect.poll(() => byTestId('context').textContent).toBe('40  40% meter');
		await screen.rerender({ high: 30, optimum: 0 });
		expect(withStatus()).toEqual(parts);
		expect(attribute('data-status')).toBe('suboptimum');
		await screen.rerender({ high: undefined });
		expect(attribute('data-status')).toBe('optimum');
		await screen.rerender({ optimum: undefined });
		expect(withStatus()).toEqual([]);
	});

	it('gives the percentage to the CSS of everything in it', async () => {
		const screen = await render(MeterTest, { value: 1, max: 4, style: 'margin: 2px' });
		const percent = (id: string) =>
			getComputedStyle(byTestId(id)).getPropertyValue('--meter-percent').trim();
		expect([percent('meter'), percent('track'), percent('value')]).toEqual(['25%', '25%', '25%']);
		await screen.rerender({ value: 3 });
		expect([percent('meter'), percent('track'), percent('value')]).toEqual(['75%', '75%', '75%']);
		expect(byTestId('meter').style.margin).toBe('2px');
	});

	it('formats the value, and follows the locale', async () => {
		const format = { style: 'unit', unit: 'gigabyte', maximumFractionDigits: 1 } as const;
		const screen = await render(MeterTest, { value: 1.5, max: 4, format, locale: 'de-DE' });
		expect(attribute('aria-valuetext')).toBe('1,5\u00a0GB');
		expect(byTestId('value').textContent).toBe('1,5\u00a0GB');
		await screen.rerender({ locale: 'en-US' });
		await expect.poll(() => byTestId('value').textContent).toBe('1.5 GB');
	});

	it('tells the status in the text of getValueText, and aria-valuetext wins', async () => {
		const getValueText = vi.fn((text: string, _: number, status?: string) => `${text}, ${status}`);
		const screen = await render(MeterTest, {
			value: 95,
			low: 70,
			high: 90,
			optimum: 0,
			getValueText
		});
		expect(attribute('aria-valuetext')).toBe('95%, critical');
		expect(getValueText).toHaveBeenLastCalledWith('95%', 95, 'critical');
		expect(byTestId('value').textContent).toBe('95%');
		await screen.rerender({ 'aria-valuetext': 'Almost full' });
		expect(attribute('aria-valuetext')).toBe('Almost full');
	});

	it('gives the state to bind:context and the element to bind:element', async () => {
		const screen = await render(MeterTest, { value: 95, low: 70, high: 90, optimum: 0 });
		await expect.poll(() => byTestId('context').textContent).toBe('95 critical 95% meter');
		await screen.rerender({ value: 10 });
		await expect.poll(() => byTestId('context').textContent).toBe('10 optimum 10% meter');
	});

	it('keeps the class, the style and the other attributes', async () => {
		const screen = await render(MeterTest, {
			class: 'a',
			style: 'margin: 2px',
			id: 'disk',
			title: 'T'
		});
		expect(byTestId('meter').className).toBe('a');
		expect(byTestId('meter').style.margin).toBe('2px');
		expect(byTestId('meter').id).toBe('disk');
		expect(byTestId('meter').title).toBe('T');
		await screen.rerender({ class: undefined, style: undefined });
		expect(byTestId('meter').hasAttribute('class')).toBe(false);
		expect(byTestId('meter').getAttribute('style')).toBe('--meter-percent: 31%;');
	});
});
