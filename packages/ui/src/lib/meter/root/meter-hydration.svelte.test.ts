import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import MeterTest from './meter-test.svelte';

const FIXTURE = 'src/lib/meter/root/meter-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

const byTestId = (id: string) => target!.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('Meter, hydrated', () => {
	it.each([
		{ value: 95, low: 70, high: 90, optimum: 0 },
		{ value: 31, secondLabel: 'on the server' },
		{ value: 1.5, max: 4, segments: 4, customValue: true }
	])('keeps the server elements and names the meter: %o', async (props) => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const ids = [...target.querySelectorAll<HTMLElement>('[data-testid]')].map(
			(element) => [element.dataset.testid!, element] as const
		);
		const html = byTestId('track').outerHTML;
		expect(byTestId('meter').getAttribute('aria-labelledby')).toBe(byTestId('label').id);
		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(MeterTest, { target, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		for (const [id, element] of ids) expect(byTestId(id)).toBe(element);
		expect(byTestId('track').outerHTML).toBe(html);
		expect(byTestId('meter').getAttribute('aria-labelledby')).toBe(
			[...target.querySelectorAll('[data-meter-label]')].map(({ id }) => id).join(' ')
		);
	});
});
