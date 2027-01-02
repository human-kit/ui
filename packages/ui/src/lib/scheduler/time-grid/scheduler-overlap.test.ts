import { flushSync, tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SchedulerTest from '../root/scheduler-test.svelte';
import type { SchedulerEvent } from '../types.js';

const at = (id: number, start: string, end: string) => ({
	id,
	title: `Event ${id}`,
	start: `2026-03-11T${start}:00Z`,
	end: `2026-03-11T${end}:00Z`
});
/** Three columns: 4 takes the first one again while 2 and 3 are there. 5 is alone. */
const events = [
	at(1, '09:00', '10:00'),
	at(2, '09:15', '11:00'),
	at(3, '09:30', '11:00'),
	at(4, '10:00', '11:00'),
	at(5, '12:00', '13:00')
];

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, {
		// The width of a phone.
		props: { view: 'day', events, style: 'width:360px', grid: { scrollTime: '08:30' }, ...props }
	} as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const eventOf = (id: number) =>
	document.querySelector<HTMLElement>(
		`[data-scheduler-event][data-event-id="${id}"]:not([data-preview])`
	)!;
const box = (element: Element) => element.getBoundingClientRect();
const column = () => document.querySelector<HTMLElement>('[data-scheduler-column]')!;
const variable = (element: HTMLElement, name: string) =>
	element.style.getPropertyValue(`--scheduler-event-${name}`);
const places = [1, 2, 3, 4, 5];

const read = ({ component }: { component: unknown }) =>
	(component as { read: () => { events: SchedulerEvent[] } }).read().events;

async function ready() {
	await expect.poll(() => eventOf(1)).toBeTruthy();
	await expect.poll(() => get('time-grid').scrollTop).toBeGreaterThan(0);
}

function fire(target: EventTarget, type: string, clientX: number, clientY: number) {
	const buttons = type === 'pointerup' ? 0 : 1;
	const init = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', buttons };
	target.dispatchEvent(new PointerEvent(type, { ...init, clientX, clientY }));
	flushSync();
}

/** The event that the pointer finds at a place of another one. */
function hit(id: number, x: number, y: number) {
	const { left, top } = box(eventOf(id));
	const target = document.elementFromPoint(left + x, top + y);
	return target?.closest<HTMLElement>('[data-scheduler-event]')?.dataset.eventId;
}

describe('Scheduler: the place of events at the same time', () => {
	it('tells the column, the number of columns and the span', async () => {
		await show();
		await ready();
		const values = places.map((id) =>
			['column', 'columns', 'span'].map((name) => variable(eventOf(id), name)).join(' ')
		);
		expect(values).toEqual(['0 3 1', '1 3 1', '2 3 1', '0 3 1', '0 1 1']);
	});

	it.each(['ltr', 'rtl'])('gives equal columns without a style of yours: %s', async (dir) => {
		await show({ dir });
		await ready();
		for (const id of places) {
			const event = eventOf(id);
			const [place, columns, span] = ['column', 'columns', 'span'].map((name) =>
				Number(variable(event, name))
			);
			const plain = document.createElement('div');
			plain.style.cssText =
				`position:absolute;top:${event.style.top};height:${event.style.height};` +
				`inset-inline-start:${(place / columns) * 100}%;width:calc(${(span / columns) * 100}% - 1px);`;
			column().append(plain);
			expect([box(event).left, box(event).width]).toEqual([box(plain).left, box(plain).width]);
			plain.remove();
		}
	});

	it('gives the full width to a new event, with the mouse and with the keyboard', async () => {
		await show({ onCreate: () => {} });
		await ready();
		const cursor = document.querySelector<HTMLElement>('[data-scheduler-cursor]')!;
		const { left, right, top, height } = box(column());
		const y = top + (height * 14) / 24;
		fire(column(), 'pointerdown', left + 20, y);
		fire(window, 'pointermove', left + 20, y + 40);
		const selection = document.querySelector<HTMLElement>('[data-scheduler-selection]')!;
		for (const element of [selection, cursor]) {
			expect(box(element).left).toBeCloseTo(left, 1);
			expect(box(element).right).toBeCloseTo(right, 1);
			expect(variable(element, 'columns')).toBe('1');
		}
		fire(window, 'pointerup', left + 20, y + 40);
	});
});

describe('Scheduler: events one over the other, with CSS only', () => {
	const styles = document.createElement('style');
	styles.textContent = `
		.over {
			--scheduler-event-inset: calc(60% * var(--scheduler-event-column) / max(var(--scheduler-event-columns) - 1, 1));
			--scheduler-event-width: auto;
			z-index: var(--scheduler-event-column);
		}
		.over:is(:active, :focus-visible, [data-dragging], [data-preview]) { z-index: 20; }
	`;
	const classes = { event: 'over', selection: 'over' };

	beforeEach(() => document.head.append(styles));
	afterEach(() => styles.remove());

	it('puts each event over the ones before it, up to the end of the column', async () => {
		await show({ classes });
		await ready();
		const { left, right, width } = box(column());
		const insets = places.map((id) => (box(eventOf(id)).left - left) / width);
		[0, 0.3, 0.6, 0, 0].forEach((inset, index) => expect(insets[index]).toBeCloseTo(inset, 2));
		for (const id of places) expect(box(eventOf(id)).right).toBeCloseTo(right, 1);
	});

	it('puts it at the other side on a right-to-left page', async () => {
		await show({ classes, dir: 'rtl' });
		await ready();
		const { left, right, width } = box(column());
		expect((right - box(eventOf(3)).right) / width).toBeCloseTo(0.6, 2);
		expect(box(eventOf(3)).left).toBeCloseTo(left, 1);
	});

	it('gives the pointer the event that the user sees', async () => {
		await show({ classes });
		await ready();
		const { width } = box(column());
		expect(hit(1, 5, 3)).toBe('1');
		// The title of the first event has all of the width until the next event starts.
		expect(hit(1, width * 0.9, 3)).toBe('1');
		expect(hit(3, 5, 5)).toBe('3');
		// It starts after the others, but its column is before theirs.
		expect(hit(4, 5, 5)).toBe('4');
		expect(hit(4, width * 0.4, 5)).toBe('2');
		expect(hit(4, width * 0.8, 5)).toBe('3');
	});

	it('stays below the header and the hours, with any order', async () => {
		await show({ classes: { event: 'over', header: 'my-header', axis: 'my-axis' } });
		await ready();
		const event = eventOf(3);
		event.style.zIndex = '20';
		const grid = get('time-grid');
		grid.scrollTop += box(event).top - box(grid).top - 5;
		await tick();
		const header = box(document.querySelector('.my-header')!);
		const target = document.elementFromPoint(box(event).left + 5, header.bottom - 3)!;
		expect(target.closest('.my-header')).not.toBeNull();
	});

	it('moves an event that is partly below, and shows the drag on top', async () => {
		const screen = await show({ classes });
		await ready();
		const { left, top, width } = box(eventOf(1));
		const from = document.elementFromPoint(left + 5, top + 30)!;
		fire(from, 'pointerdown', left + 5, top + 30);
		fire(window, 'pointermove', left + 5, top + 40);
		const hour = box(column()).height / 24;
		fire(window, 'pointermove', left + 5, top + 30 + hour);
		const preview = document.querySelector<HTMLElement>('[data-preview]')!;
		expect(getComputedStyle(preview).zIndex).toBe('20');
		expect(getComputedStyle(eventOf(1)).zIndex).toBe('20');
		expect(variable(preview, 'column')).toBe('0');
		expect(box(preview).left).toBeCloseTo(box(column()).left, 1);
		expect(box(preview).width).toBeCloseTo(width, 1);
		fire(window, 'pointerup', left + 5, top + 30 + hour);
		await tick();
		const next = read(screen);
		expect(next.find(({ id }) => id === 1)?.start).toBe('2026-03-11T10:00:00+00:00');
	});

	it('resizes an event at the part of its edge that the user sees', async () => {
		const screen = await show({ classes });
		await ready();
		const { left, bottom } = box(eventOf(2));
		await userEvent.hover(eventOf(2), { position: { x: 5, y: box(eventOf(2)).height - 2 } });
		await expect.poll(() => eventOf(2).querySelector('[data-scheduler-resize]')).not.toBeNull();
		const edge = document.elementFromPoint(left + 5, bottom - 2) as HTMLElement;
		expect(edge.dataset.schedulerResize).toBe('end');
		expect(edge.closest<HTMLElement>('[data-event-id]')!.dataset.eventId).toBe('2');
		const hour = box(column()).height / 24;
		fire(edge, 'pointerdown', left + 5, bottom - 2);
		fire(window, 'pointermove', left + 5, bottom + 10);
		fire(window, 'pointermove', left + 5, bottom - 2 + hour);
		fire(window, 'pointerup', left + 5, bottom - 2 + hour);
		await tick();
		const next = read(screen);
		expect(next.find(({ id }) => id === 2)?.end).toBe('2026-03-11T12:00:00+00:00');
	});

	it('goes through the events in the order of time, with the focus on top', async () => {
		await show({ classes });
		await ready();
		get('time-grid').focus();
		eventOf(1).focus();
		for (const id of [2, 3, 4, 5]) {
			await userEvent.keyboard('{ArrowDown}');
			expect(document.activeElement).toBe(eventOf(id));
			expect(getComputedStyle(eventOf(id)).zIndex).toBe('20');
		}
		await userEvent.keyboard('{ArrowUp}');
		expect(hit(4, box(column()).width * 0.8, 5)).toBe('4');
		// A pick up with the keyboard uses the same place as the mouse.
		await userEvent.keyboard(' {ArrowDown}');
		const preview = document.querySelector<HTMLElement>('[data-preview]')!;
		expect(getComputedStyle(preview).zIndex).toBe('20');
		await userEvent.keyboard('{Escape}');
	});
});
