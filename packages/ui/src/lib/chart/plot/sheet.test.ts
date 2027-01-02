import { flushSync, hydrate, mount, unmount } from 'svelte';
import { beforeAll, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';
import ServerShapeTest from '../root/server-shape-test.svelte';

const FIXTURE = 'src/lib/chart/root/server-shape-test.svelte';
const served = new Map<boolean, string>();

// The first render of a run compiles the chart for the server, which is slow on a busy machine.
beforeAll(async () => {
	for (const round of [false, true])
		served.set(round, await commands.renderOnServer(FIXTURE, { round }));
}, 90_000);

// In a box without a size there is no measure, thus the chart stays as it is before the first one.
describe('The style sheet of a plot before the first measure', () => {
	it.each([
		['hydrated', false],
		['hydrated', true],
		['mounted', false]
	])('is the one of the server, %s with round %s', async (start, round) => {
		const target = document.createElement('div');
		target.style.cssText = 'display: none; width: 500px';
		target.innerHTML = served.get(round)!;
		document.body.append(target);
		const sheets = () => [...target.querySelectorAll('[data-plot] style')];
		const [text] = sheets().map((sheet) => sheet.textContent);
		const id = /data-chart-id='([^']+)'/;
		expect(text).toMatch(id);

		if (start === 'mounted') target.replaceChildren();
		const app = (start === 'mounted' ? mount : hydrate)(ServerShapeTest, {
			target,
			props: { round }
		});
		flushSync();
		const plot = target.querySelector('[data-plot]')!;
		expect(sheets()).toHaveLength(1);
		expect(plot.lastElementChild).toBe(sheets()[0]);
		// The chart makes an id of its own in a browser.
		expect(sheets()[0].textContent!.match(id)![1]).toBe(plot.getAttribute('data-chart-id'));
		// The browser guesses other margins for the axes, but the properties are the same ones.
		const names = (sheet: string | null) => sheet!.match(/--hk-chart-\w+:(?=-?[\d.]+)/g);
		if (start === 'hydrated') expect(names(sheets()[0].textContent)).toEqual(names(text));
		else expect(names(sheets()[0].textContent)).toContain('--hk-chart-inner:');

		target.style.display = '';
		await expect.poll(() => plot.getAttribute('width')).toBe('500');
		expect(sheets()).toHaveLength(0);
		await unmount(app);
		target.remove();
	});
});
