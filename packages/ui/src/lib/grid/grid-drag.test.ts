import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Drag from './grid-drag-test.svelte';

type Handle = {
	tasks: string;
	other: string;
	dropped: string;
	rows: { name: string; team: string; parent: number | null }[];
};
const handle = () => (window as unknown as { dragTest: Handle }).dragTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 50));
	await frame();
};
const row = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body]>.hkg-r')].find((r) =>
		r.textContent!.includes(name)
	)!;
const grip = (name: string) => row(name).querySelector<HTMLElement>('[data-grid-row-handle]')!;
const said = () =>
	[...document.querySelectorAll('[role="status"]')].map((e) => e.textContent).join('');
/** A drag with real pointer events: from the handle to a part of the height of an element. */
async function drag(from: HTMLElement, to: HTMLElement, part = 0.2) {
	const a = from.getBoundingClientRect(),
		b = to.getBoundingClientRect();
	const at = (type: string, x: number, y: number, target: EventTarget) =>
		target.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				pointerId: 7,
				button: 0,
				clientX: x,
				clientY: y
			})
		);
	const x = a.x + a.width / 2,
		y = a.y + a.height / 2;
	at('pointerdown', x, y, from);
	at('pointermove', x, y + 10, document);
	at('pointermove', b.x + 60, b.y + b.height * part, document);
	await frame();
	at('pointerup', b.x + 60, b.y + b.height * part, document);
	await settle();
}
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(900, 800);
	render(Drag, props);
	await settle();
}

describe('Grid row dragging', () => {
	it('moves a row by a drag of its handle, and writes the items', async () => {
		await mount();
		expect(grip('Ada').parentElement!.getAttribute('aria-label')).toMatch(/^Move /);
		await drag(grip('Dee'), row('Bob'));
		expect(handle().tasks).toBe('Ada Dee Bob Cid');
		expect(said()).toContain('moved');
		expect(document.querySelector('[data-grid-drop-line], [data-grid-drag]')).toBeNull();
		expect(await axeViolations()).toBe('');
	});

	it('moves all the selected rows together', async () => {
		await mount();
		await userEvent.click(row('Ada').querySelector('[data-column="name"]')!);
		await userEvent.click(row('Cid').querySelector('[data-column="name"]')!);
		await drag(grip('Cid'), row('Dee'), 0.8);
		expect(handle().tasks).toBe('Bob Dee Ada Cid');
	});

	it('moves with the keyboard: a pick and a drop, or one step', async () => {
		await mount();
		grip('Ada').parentElement!.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(said).toContain('picked up');
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
		await frame();
		expect(document.querySelector('[data-grid-drop-line]')).not.toBeNull();
		await userEvent.keyboard('{Enter}');
		await settle();
		expect(handle().tasks).toBe('Bob Cid Ada Dee');
		expect(document.activeElement!.closest('.hkg-r')!.textContent).toContain('Ada');
		await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
		await settle();
		expect(handle().tasks).toBe('Bob Ada Cid Dee');
		await userEvent.keyboard('{Enter}{ArrowDown}{Escape}');
		await settle();
		expect(handle().tasks).toBe('Bob Ada Cid Dee');
		await expect.poll(said).toBe('Move cancelled');
		expect(document.querySelector('[data-grid-drop-line]')).toBeNull();
	});

	it('moves without a drag: a press on the handle, then a press on the place', async () => {
		await mount();
		await userEvent.click(grip('Dee'));
		await userEvent.click(row('Ada'), { position: { x: 100, y: 4 } });
		await settle();
		expect(handle().tasks).toBe('Dee Ada Bob Cid');
	});

	it('gives the fields of the group where a row goes', async () => {
		await mount({ setup: 'group' });
		await drag(grip('Ada'), row('Dee'), 0.8);
		expect(handle().tasks).toBe('Bob Cid Dee Ada');
		expect(handle().rows.at(-1)!.team).toBe('blue');
	});

	it('puts a row inside a tree row, and never inside itself', async () => {
		await mount({ setup: 'tree' });
		await drag(grip('Cid'), row('Dee'), 0.5);
		expect(handle().rows.find((r) => r.name === 'Cid')!.parent).toBe(4);
		const before = handle().tasks;
		// Ada has Bob inside: Ada cannot go into Bob.
		await drag(grip('Ada'), row('Bob'), 0.5);
		expect(handle().tasks).toBe(before);
		expect(handle().rows.find((r) => r.name === 'Ada')!.parent).toBeNull();
	});

	it('takes rows to a different grid and to a drop area', async () => {
		await mount({ setup: 'two' });
		await drag(grip('Cid'), row('Zed'), 0.8);
		expect([handle().tasks, handle().other]).toEqual(['Ada Bob Dee', 'Zed Cid']);
		await drag(grip('Ada'), document.querySelector('[data-testid="zone"]')!, 0.5);
		expect(handle().dropped).toBe('ADA');
		expect(handle().tasks).toBe('Ada Bob Dee');
		// The keyboard reaches the other grid with Tab.
		grip('Bob').parentElement!.focus();
		await userEvent.keyboard('{Enter}{Tab}{Enter}');
		await settle();
		expect([handle().tasks, handle().other]).toEqual(['Ada Dee', 'Bob Zed Cid']);
		expect(await axeViolations()).toBe('');
	});
});
