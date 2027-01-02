import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Component } from 'svelte';
import RangeHero from './daterangepicker/demos/hero.svelte';
import RangeBounds from './daterangepicker/demos/bounds.svelte';
import DateHero from './datepicker/demos/hero.svelte';
import DateBounds from './datepicker/demos/bounds.svelte';
import BirthDate from './datepicker/demos/birth-date.svelte';
import TimeHero from './timepicker/demos/hero.svelte';
import TimeBounds from './timepicker/demos/bounds.svelte';
import TwelveHour from './timepicker/demos/twelve-hour.svelte';
import CalendarHero from './calendar/demos/hero.svelte';
import CalendarRange from './calendar/demos/range.svelte';
import CalendarLocale from './calendar/demos/locale.svelte';
import CalendarBirthDate from './calendar/demos/birth-date.svelte';
import '../app.css';

// The room of a demo on phones of 320 to 430 px. A phone makes the text up to 30 % larger, and the
// boxes keep their size.
const widths = [228, 268, 298, 338];
const textSizes = [15, 17.5, 20.8];

let style: HTMLStyleElement | undefined;
let host: HTMLElement | undefined;
afterEach(() => {
	style?.remove();
	host?.remove();
});

async function mount(demo: Component, width: number, textSize: number) {
	style = document.createElement('style');
	style.textContent = `[data-room] * { font-size: ${textSize}px !important; }`;
	document.head.append(style);
	host = document.createElement('div');
	host.dataset.room = '';
	host.style.cssText = `display: flex; justify-content: center; width: ${width}px`;
	document.body.append(host);
	return await render(demo, {}, { baseElement: host });
}

const middle = (rect: DOMRect) => rect.top + rect.height / 2;

describe('the field of a picker on a phone', () => {
	it.each(
		Object.entries({
			RangeHero,
			RangeBounds,
			DateHero,
			DateBounds,
			BirthDate,
			TimeHero,
			TimeBounds,
			TwelveHour
		})
	)('%s: the button stays at the side of the text', async (_, demo) => {
		for (const width of widths) {
			for (const textSize of textSizes) {
				const screen = await mount(demo as Component, width, textSize);
				const button = host!.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!;
				const field = button.parentElement!;
				const at = `${width} px, text of ${textSize} px`;
				expect(field.scrollWidth, at).toBeLessThanOrEqual(field.clientWidth);
				const box = button.getBoundingClientRect();
				expect(Math.abs(middle(box) - middle(field.getBoundingClientRect())), at).toBeLessThan(1);
				for (const segment of host!.querySelectorAll('[role="spinbutton"]')) {
					expect(segment.getBoundingClientRect().right, at).toBeLessThanOrEqual(box.left + 1);
				}
				await screen.unmount();
				style!.remove();
				host!.remove();
			}
		}
	});
});

describe('the calendar demos on a phone', () => {
	it.each(Object.entries({ CalendarHero, CalendarRange, CalendarLocale, CalendarBirthDate }))(
		'%s: the month has no more width than the demo',
		async (_, demo) => {
			for (const width of widths) {
				const screen = await mount(demo as Component, width, 15);
				expect(host!.scrollWidth, `${width} px`).toBeLessThanOrEqual(width);
				await screen.unmount();
				style!.remove();
				host!.remove();
			}
		}
	);
});
