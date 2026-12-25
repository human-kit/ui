import { mount, unmount, type ComponentProps } from 'svelte';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SegmentDirectionTest from './segment-direction-test.svelte';

type Props = ComponentProps<typeof SegmentDirectionTest>;

const DATE: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

const byPlace = (items: [name: string, x: number][]) =>
	items.sort((a, b) => a[1] - b[1]).map(([name]) => name);

/** The parts of the text of `Intl`, from left to right as this browser paints them in the page. */
function painted(locale: string, options: Intl.DateTimeFormatOptions, dir = 'rtl') {
	const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
	const parts = formatter.formatToParts(new Date(Date.UTC(2026, 11, 14, 9, 30, 45)));
	const line = document.createElement('div');
	line.dir = dir;
	line.style.cssText = 'font: 16px sans-serif; width: 500px;';
	const text = document.createTextNode(parts.map((part) => part.value).join(''));
	line.append(text);
	document.body.append(line);
	const range = document.createRange();
	let end = 0;
	const places = parts.map((part): [string, number] => {
		range.setStart(text, end);
		range.setEnd(text, (end += part.value.length));
		const { left, right } = range.getBoundingClientRect();
		return [part.type, (left + right) / 2];
	});
	line.remove();
	return byPlace(places.filter(([type]) => type !== 'literal' && type !== 'era'));
}

const middle = (element: Element) => {
	const { left, right } = element.getBoundingClientRect();
	return (left + right) / 2;
};
const segments = (root: ParentNode = document) =>
	[...root.querySelectorAll<HTMLElement>('[contenteditable][data-type]')].sort(
		(a, b) => middle(a) - middle(b)
	);
/** The segments and the separators, from left to right. */
const allShown = () =>
	[...document.querySelectorAll<HTMLElement>('[data-type]')]
		.sort((a, b) => middle(a) - middle(b))
		.map((element) => element.dataset.type)
		.join(' ');
const shown = (root?: ParentNode) => segments(root).map((segment) => segment.dataset.type);

async function setup(props: Props) {
	await render(SegmentDirectionTest, props);
	await new Promise((resolve) => requestAnimationFrame(resolve));
}

const LOCALES = [
	'he',
	'ar',
	'ar-EG',
	'fa',
	'ur',
	'ckb',
	'sd',
	'ug',
	'en-US',
	'es-CO',
	'ko',
	'sv',
	'cs',
	'bg'
];

describe('The segments of a date and of a time in a right-to-left page', () => {
	describe.each(LOCALES)('%s', (locale) => {
		it.each<[string, Props, Intl.DateTimeFormatOptions]>([
			['a date', { part: 'date', locale }, DATE],
			['an empty date', { part: 'date', locale, empty: true }, DATE],
			['a time', { part: 'time', locale }, { ...TIME, hourCycle: 'h23' }],
			[
				'a time with the seconds',
				{ part: 'time', locale, seconds: true },
				{ ...TIME, second: '2-digit', hourCycle: 'h23' }
			],
			[
				'a time with the day period',
				{ part: 'time', locale, hourCycle: 12 },
				{ ...TIME, hourCycle: 'h12' }
			],
			[
				'an empty time with the day period',
				{ part: 'time', locale, hourCycle: 12, empty: true },
				{ ...TIME, hourCycle: 'h12' }
			]
		])('paints %s as the browser paints its text', async (_, props, options) => {
			await setup(props);
			expect(shown()).toEqual(painted(locale, options));
		});
	});

	it('keeps the separators between their segments', async () => {
		await setup({ part: 'time', locale: 'he', hourCycle: 12 });
		expect(allShown()).toBe('dayPeriod literal hour literal minute');
	});

	it.each<[string, Props, string]>([
		['a date in Hebrew', { part: 'date', locale: 'he' }, 'day literal month literal year'],
		['a date in Arabic', { part: 'date', locale: 'ar' }, 'year literal month literal day'],
		['a time', { part: 'time', locale: 'he' }, 'hour literal minute']
	])('keeps the separators of the app between their segments: %s', async (_, props, expected) => {
		await setup({ ...props, ownSeparators: true });
		expect(allShown()).toBe(expected);
	});

	it.each([
		['', 'right'],
		['justify-content: flex-start', 'right'],
		['justify-content: flex-end', 'left'],
		['justify-content: center', 'center']
	])('keeps the segments at their side of a wide group: "%s"', async (style, side) => {
		await setup({ part: 'date', locale: 'he', groupStyle: `; width: 300px; ${style}` });
		const box = document.querySelector('[role="group"]')!.getBoundingClientRect();
		const list = segments();
		expect(shown()).toEqual(['day', 'month', 'year']);
		const left = list[0].getBoundingClientRect().left - box.left;
		const right = box.right - list.at(-1)!.getBoundingClientRect().right;
		if (side === 'center') expect(Math.abs(left - right)).toBeLessThan(2);
		else expect(side === 'right' ? right : left).toBeLessThan(6);
	});

	it.each(['he', 'ar'])('puts the start of a range at the right, in %s', async (locale) => {
		await setup({ part: 'range', locale });
		const start = document.querySelector('[data-testid="start"]')!;
		const end = document.querySelector('[data-testid="end"]')!;
		expect(shown(start)).toEqual(painted(locale, DATE));
		expect(shown(end)).toEqual(painted(locale, DATE));
		expect(middle(start)).toBeGreaterThan(middle(end));
	});

	it('leaves a left-to-right page and a left-to-right group as they are', async () => {
		await setup({ part: 'date', locale: 'he', dir: 'ltr' });
		expect(shown()).toEqual(['day', 'month', 'year']);
		expect(document.querySelector<HTMLElement>('[role="group"]')!.style.flexDirection).toBe('');
	});

	it.each(['ltr', 'rtl'] as const)(
		'keeps the styles of the app on the group, in %s',
		async (dir) => {
			const groupStyle = '; justify-content: center; color: red';
			await setup({ part: 'date', locale: 'he', dir, groupStyle });
			const { style } = document.querySelector<HTMLElement>('[role="group"]')!;
			expect([style.justifyContent, style.color, style.gap]).toEqual(['center', 'red', '2px']);
		}
	);

	it.each([
		['he', ['day', 'month', 'year']],
		['ar', ['day', 'month', 'year']],
		['en-US', ['month', 'day', 'year']]
	])('keeps the dir of the consumer on the group, in %s', async (locale, order) => {
		await setup({ part: 'date', locale, groupDir: 'ltr' });
		expect(shown()).toEqual(order);
	});

	it('follows a direction that changes later', async () => {
		await setup({ part: 'time', locale: 'en-US', hourCycle: 12, dir: 'ltr' });
		expect(shown()).toEqual(['hour', 'minute', 'dayPeriod']);
		document.querySelector<HTMLElement>('[dir="ltr"]')!.dir = 'rtl';
		await expect.poll(() => shown()).toEqual(['dayPeriod', 'hour', 'minute']);
	});
});

describe('The arrow keys in a right-to-left page', () => {
	const place = (list: HTMLElement[]) => list.indexOf(document.activeElement as HTMLElement);

	it.each<[string, Props]>([
		['a date in Hebrew', { part: 'date', locale: 'he' }],
		['a date in Arabic', { part: 'date', locale: 'ar' }],
		['a time', { part: 'time', locale: 'he', hourCycle: 12, seconds: true }],
		['a range in Hebrew', { part: 'range', locale: 'he' }],
		['a range in Arabic', { part: 'range', locale: 'ar' }],
		['a date with its own dir', { part: 'date', locale: 'he', groupDir: 'ltr' }]
	])('go to the segment at their side: %s', async (_, props) => {
		await setup(props);
		const list = segments();
		list[0].focus();
		for (let index = 1; index < list.length; index++) {
			await userEvent.keyboard('{ArrowRight}');
			expect(place(list)).toBe(index);
		}
		for (let index = list.length - 2; index >= 0; index--) {
			await userEvent.keyboard('{ArrowLeft}');
			expect(place(list)).toBe(index);
		}
	});

	it.each<Props>([
		{ part: 'date', locale: 'he' },
		{ part: 'range', locale: 'he' },
		{ part: 'time', locale: 'he' }
	])('go to the trigger at the left, and back: $part', async (props) => {
		await setup(props);
		const [leftmost] = segments();
		const trigger = document.querySelector<HTMLElement>('[data-testid="trigger"]')!;
		expect(middle(trigger)).toBeLessThan(middle(leftmost));
		leftmost.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(trigger);
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(trigger);
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(leftmost);
	});

	it('skip a segment with display: none', async () => {
		await setup({ part: 'date', locale: 'he' });
		const [left, hidden, right] = segments();
		hidden.style.display = 'none';
		right.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(left);
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(document.querySelector('[data-testid="trigger"]'));
	});

	it('go from one row of a range to the other', async () => {
		await setup({ part: 'range', locale: 'he', stacked: true });
		const start = segments(document.querySelector('[data-testid="start"]')!);
		const end = segments(document.querySelector('[data-testid="end"]')!);
		start[0].focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(end.at(-1));
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(start[0]);
	});
});

/** The active element, also in a shadow root. */
function active() {
	let element = document.activeElement;
	while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
	return element as HTMLElement | null;
}

const PICKERS: Props[] = [
	{ part: 'date', locale: 'en-US', dir: 'ltr' },
	{ part: 'range', locale: 'en-US', dir: 'ltr' },
	{ part: 'time', locale: 'en-US', dir: 'ltr', hourCycle: 12 }
];
/** The segments in the order of the document, and the trigger. */
const stops = (root: ParentNode) => [
	...root.querySelectorAll<HTMLElement>('[contenteditable][data-type]'),
	root.querySelector<HTMLElement>('[data-testid="trigger"]')!
];

async function walk(list: HTMLElement[], [forward, back]: string[]) {
	list[0].focus();
	for (const stop of list.slice(1)) {
		await userEvent.keyboard(forward);
		expect(active()).toBe(stop);
	}
	for (const stop of list.slice(0, -1).reverse()) {
		await userEvent.keyboard(back);
		expect(active()).toBe(stop);
	}
	await userEvent.keyboard(back);
	expect(active()).toBe(list[0]);
}
const LTR_KEYS = ['{ArrowRight}', '{ArrowLeft}'];

describe('The arrow keys in a left-to-right page', () => {
	it.each(PICKERS)('go through the segments and the trigger: $part', async (props) => {
		await setup(props);
		await walk(stops(document), LTR_KEYS);
	});

	it.each(PICKERS)('go on to the next line of a group that wraps: $part', async (props) => {
		await setup({ ...props, groupStyle: '; flex-wrap: wrap; width: 60px;' });
		const list = stops(document);
		const [first, last] = [list[0], list.at(-2)!].map((stop) => stop.getBoundingClientRect());
		expect(last.top).toBeGreaterThan(first.top);
		await walk(list, LTR_KEYS);
	});

	it.each(PICKERS)('go through a scaled group: $part', async (props) => {
		await setup(props);
		document.querySelector<HTMLElement>('[data-direction-page]')!.style.transform = 'scale(0.4)';
		await walk(stops(document), LTR_KEYS);
	});

	it.each(PICKERS)('stop at a segment with display: none: $part', async (props) => {
		await setup(props);
		const [first, hidden, third] = stops(document);
		hidden.style.display = 'none';
		first.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe(first);
		third.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(active()).toBe(third);
	});
});

describe('The arrow keys in a shadow root', () => {
	it.each([
		...PICKERS.map((props) => [props.part, 'ltr', props] as const),
		...PICKERS.map((props) => [props.part, 'rtl', { ...props, locale: 'ar', dir: 'rtl' }] as const)
	])('go through the segments and the trigger: %s, %s', async (part, dir, props) => {
		const host = document.createElement('div');
		document.body.append(host);
		const root = host.attachShadow({ mode: 'open' });
		const target = document.createElement('div');
		root.append(target);
		const component = mount(SegmentDirectionTest, { target, props: props as Props });
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const errors: unknown[] = [];
		const onError = (event: ErrorEvent) => {
			event.preventDefault();
			errors.push(event.error);
		};
		window.addEventListener('error', onError);
		try {
			let list = stops(root);
			if (dir === 'rtl') {
				// By their place, from right to left. The start of a range is at the right.
				list = list.sort((a, b) => middle(b) - middle(a));
			}
			await walk(list, dir === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : LTR_KEYS);
			expect(errors).toEqual([]);
		} finally {
			window.removeEventListener('error', onError);
			await unmount(component);
			host.remove();
		}
	});
});

describe('The columns of a clock in a right-to-left page', () => {
	it.each(['he', 'ar', 'en-US'])(
		'are in the order of the time as a text, in %s',
		async (locale) => {
			await setup({ part: 'clock', locale, hourCycle: 12, seconds: true });
			const columns = [...document.querySelectorAll<HTMLElement>('[role="spinbutton"]')];
			const [hour, minute, second, dayPeriod] = columns;
			const list = columns.slice().sort((a, b) => middle(a) - middle(b));
			expect(list).toEqual([dayPeriod, hour, minute, second]);
			list[0].focus();
			for (const column of list.slice(1)) {
				await userEvent.keyboard('{ArrowRight}');
				expect(document.activeElement).toBe(column);
			}
			await userEvent.keyboard('{ArrowLeft}');
			expect(document.activeElement).toBe(minute);
		}
	);
});
