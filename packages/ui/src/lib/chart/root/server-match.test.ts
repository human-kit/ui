import { flushSync, hydrate, unmount, type Component } from 'svelte';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import '../../../../../../docs/src/lib/docs/chart-demos.css';

// What a person sees at load: the chart from the server, without JavaScript, and then the chart
// that the browser hydrates. Each demo of the docs, in the box of a chart on a phone and on a desk.
const DOCS = '../../../../../../docs/src/content/';
const demos = Object.entries(
	import.meta.glob<Component>('../../../../../../docs/src/content/chart*/demos/*.svelte', {
		eager: true,
		import: 'default'
	})
).map(([path, Demo]) => ({ name: path.slice(DOCS.length).replace('/demos/', '/'), path, Demo }));

const served = new Map<string, string>();
// A server formats in its own locale, and the browser in that of the user. A demo without a
// `locale` would compare two languages: the browser takes the locale of the server here.
const { NumberFormat, DateTimeFormat } = Intl;
beforeAll(async () => {
	const locale = await commands.localeOnServer();
	Intl.NumberFormat = class extends NumberFormat {
		constructor(locales: Intl.LocalesArgument = locale, options?: Intl.NumberFormatOptions) {
			super(locales as string, options);
		}
	} as typeof NumberFormat;
	Intl.DateTimeFormat = class extends DateTimeFormat {
		constructor(locales: Intl.LocalesArgument = locale, options?: Intl.DateTimeFormatOptions) {
			super(locales as string, options);
		}
	} as typeof DateTimeFormat;
	for (const { name, path } of demos) {
		const file = path.replace(/^(\.\.\/)+/, '../../');
		served.set(name, await commands.renderOnServer(file));
	}
}, 240_000);
afterAll(() => void Object.assign(Intl, { NumberFormat, DateTimeFormat }));

let page: HTMLElement | undefined;
afterEach(() => page?.remove());

type Box = [left: number, top: number, width: number, height: number];
type Parts = ReturnType<typeof parts>;
type Look = { parts: Parts; unreadable: string[] };

/** The boxes of the parts of each chart in `box`, from the corner of `box`. */
function parts(box: HTMLElement) {
	const origin = box.getBoundingClientRect();
	const of = (elements: Element[]): Box | null => {
		const rects = elements
			.filter((el) => getComputedStyle(el).visibility !== 'hidden')
			.map((el) => el.getBoundingClientRect())
			.filter((r) => r.width || r.height);
		if (!rects.length) return null;
		const left = Math.min(...rects.map((r) => r.left));
		const top = Math.min(...rects.map((r) => r.top));
		return [
			left - origin.left,
			top - origin.top,
			Math.max(...rects.map((r) => r.right)) - left,
			Math.max(...rects.map((r) => r.bottom)) - top
		];
	};
	const out = new Map<string, Box>();
	const add = (name: string, elements: Element[]) => {
		const found = of(elements);
		if (found) out.set(name, found);
	};
	box.querySelectorAll('[data-chart]').forEach((chart, c) => {
		add(`${c} figure`, [chart]);
		chart.querySelectorAll('svg[data-plot]').forEach((plot) => {
			add(`${c} plot`, [plot]);
			plot.querySelectorAll('[data-mark]').forEach((mark, m) => {
				add(`${c} mark ${mark.getAttribute('data-mark')} ${m}`, [
					...mark.querySelectorAll('path, rect, circle, line')
				]);
			});
			const seen = new Map<string, number>();
			plot.querySelectorAll('text').forEach((text) => {
				const name = `${c} text ${text.textContent!.trim()}`;
				const n = seen.get(name) ?? 0;
				seen.set(name, n + 1);
				add(`${name} #${n}`, [text]);
			});
		});
	});
	return out;
}

const far = (a: Box, b: Box) =>
	Math.max(
		Math.abs(a[0] - b[0]),
		Math.abs(a[1] - b[1]),
		Math.abs(a[0] + a[2] - b[0] - b[2]),
		Math.abs(a[1] + a[3] - b[1] - b[3])
	);

/** The texts of a plot that are cut by its edge, or that are on another text. */
function unreadable(box: HTMLElement) {
	const out: string[] = [];
	for (const plot of box.querySelectorAll('svg[data-plot]')) {
		const frame = plot.getBoundingClientRect();
		const texts = [...plot.querySelectorAll('text')]
			.filter((text) => getComputedStyle(text).visibility !== 'hidden' && text.textContent!.trim())
			.map((text) => ({ name: text.textContent!.trim(), at: text.getBoundingClientRect() }));
		texts.forEach(({ name, at }, i) => {
			// A chart from a server shows what goes out of its plot: a few pixels are not a cut.
			if (at.left < frame.left - 4 || at.right > frame.right + 4) out.push(`${name} is cut`);
			for (const other of texts.slice(i + 1)) {
				const across = Math.min(at.right, other.at.right) - Math.max(at.left, other.at.left);
				const down = Math.min(at.bottom, other.at.bottom) - Math.max(at.top, other.at.top);
				if (across > 2 && down > 3) out.push(`${name} is on ${other.name}`);
			}
		});
	}
	return out;
}

/**
 * The chart of each demo from a server, and then hydrated, in a box of `width` pixels. One demo is
 * on the page at a time: each server render counts its ids from the start.
 */
async function compare(width: number) {
	const out: { name: string; before: Look; after: Look }[] = [];
	await document.fonts.ready;
	for (const { name, Demo } of demos) {
		const box = (page = document.createElement('div'));
		// The font for which a server guesses the widths.
		box.style.cssText = `font-family: Arial, sans-serif; width: ${width}px`;
		box.innerHTML = served.get(name)!;
		document.body.append(box);
		const before = { parts: parts(box), unreadable: unreadable(box) };
		const app = hydrate(Demo, { target: box });
		flushSync();
		for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
		out.push({ name, before, after: { parts: parts(box), unreadable: unreadable(box) } });
		await unmount(app);
		box.remove();
	}
	return out;
}

describe('a chart from a server, without JavaScript', () => {
	// The widths of a chart on phones of 360, 390 and 412 px: all of the parts are in their place.
	it.each([268, 298, 320])(
		'is where the browser draws it, in a box of %i px',
		async (width) => {
			const found: Record<string, string[]> = {};
			for (const { name, before, after } of await compare(width)) {
				// A label along a radius has a box that is on the next one, also in the browser.
				const wrong = before.unreadable.filter((text) => !after.unreadable.includes(text));
				for (const [part, at] of before.parts) {
					const now = after.parts.get(part);
					if (!now) wrong.push(`${part} goes`);
					else if (far(at, now) > 3.5) wrong.push(`${part} moves ${far(at, now).toFixed(1)}`);
				}
				for (const part of after.parts.keys())
					if (!before.parts.has(part)) wrong.push(`${part} comes`);
				if (wrong.length) found[name] = wrong;
			}
			expect(found).toEqual({});
		},
		90_000
	);

	// A wide box has more ticks than the phone for which the server draws: they come at hydration.
	// The marks must not move, and no text of the server can be cut or on another one.
	it('keeps its marks in their place in a box of 572 px', async () => {
		const found: Record<string, string[]> = {};
		for (const { name, before, after } of await compare(572)) {
			// A label along a radius has a box that is on the next one, also in the browser.
			const wrong = before.unreadable.filter((text) => !after.unreadable.includes(text));
			for (const [part, at] of before.parts) {
				if (part.includes(' text ')) continue;
				const now = after.parts.get(part);
				if (!now) wrong.push(`${part} goes`);
				else if (far(at, now) > 8.5) wrong.push(`${part} moves ${far(at, now).toFixed(1)}`);
			}
			if (wrong.length) found[name] = wrong;
		}
		expect(found).toEqual({});
	}, 90_000);
});
