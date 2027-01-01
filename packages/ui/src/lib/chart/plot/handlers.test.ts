import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import HandlersTest from './handlers-test.svelte';

const points = () => [...document.querySelectorAll<SVGElement>('[data-point]')];
const selected = () => document.querySelector('[data-testid="selected"]')!.textContent;
const press = (key: string) =>
	document.activeElement!.dispatchEvent(
		new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
	);
const click = (point: SVGElement) =>
	point.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

describe('the handlers of the consumer on Chart.Plot', () => {
	it('run together with the ones of the chart', async () => {
		const names = ['onclick', 'onkeydown', 'onfocusin', 'onfocusout'] as const;
		const handlers = Object.fromEntries(names.map((name) => [name, vi.fn()]));
		await render(HandlersTest, { handlers });

		points()[0].focus();
		expect(handlers.onfocusin).toHaveBeenCalledOnce();
		press('ArrowRight');
		expect(handlers.onkeydown).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(points()[1]);
		expect(handlers.onfocusout).toHaveBeenCalledOnce();
		await expect.poll(() => points()[1].hasAttribute('data-focused')).toBe(true);

		click(points()[1]);
		await tick();
		expect(handlers.onclick).toHaveBeenCalledOnce();
		expect(selected()).toBe('2');
	});

	it('stop the ones of the chart with `preventDefault`', async () => {
		const prevent = (event: Event) => event.preventDefault();
		await render(HandlersTest, { handlers: { onclick: prevent, onkeydown: prevent } });
		points()[0].focus();
		press('ArrowRight');
		expect(document.activeElement).toBe(points()[0]);
		click(points()[0]);
		await tick();
		expect(selected()).toBe('');
	});

	it('can change', async () => {
		const [first, second] = [vi.fn(), vi.fn()];
		const { rerender } = await render(HandlersTest, { handlers: { onclick: first } });
		await rerender({ handlers: { onclick: second } });
		click(points()[0]);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledOnce();
		await rerender({ handlers: {} });
		click(points()[1]);
		await tick();
		expect(second).toHaveBeenCalledOnce();
		expect(selected()).toBe('2');
	});
});
