import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { CellFormulaText, GridFormulas } from './formula/index.js';
import type { GridApi, GridTool } from './index.js';
import Formulas from './grid-formula-test.svelte';

type Product = {
	id: number;
	name: string;
	price: number;
	qty: number;
	total: number;
	note: string;
	big: boolean;
};
type Handle = {
	grid: GridApi<Product>;
	formulas: GridFormulas<
		Product,
		Product,
		number,
		'id' | 'name' | 'price' | 'qty' | 'total' | 'note' | 'big'
	>;
	items(): Product[];
	tools(access?: 'read'): GridTool[];
};
const handle = () => (window as unknown as { formulated: () => Handle }).formulated();
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await wait();
	await frame();
};
const all = <E extends Element = HTMLElement>(s: string, of: ParentNode = document) => [
	...of.querySelectorAll<E>(s)
];
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
/** The cell of the product with a key, in a column. The rows of the body start at the second row. */
const cell = (key: number, column: string) =>
	document.querySelector<HTMLElement>(
		`[data-grid-body] [role="row"][aria-rowindex="${key + 1}"] [data-column="${column}"]`
	)!;
const text = (key: number, column: string) => clean(cell(key, column).textContent);
const column = (id: string) => [1, 2, 3, 4, 5, 6].map((key) => text(key, id));
const editor = () => document.querySelector<HTMLInputElement>('.hkg-fx input');
const barInput = () => document.querySelector<HTMLInputElement>('.hkg-fbar input')!;
const barName = () => clean(document.querySelector('.hkg-fbar-name')?.textContent);
const options = () =>
	all('[role="option"]').map((o) => clean(o.querySelector('span')?.textContent));
const button = (name: string) =>
	all<HTMLButtonElement>('button').find((b) => (b.ariaLabel ?? clean(b.textContent)) === name)!;
const said = () => all('[data-grid-root] [role="status"]').map((s) => clean(s.textContent));
const focused = () => {
	const at = document.activeElement as HTMLElement;
	const row = at.closest('[role="row"]')?.getAttribute('aria-rowindex');
	return `${at.getAttribute('data-column')} ${row ? Number(row) - 1 : ''}`;
};

async function mount(props: Record<string, unknown> = {}) {
	const log: CellFormulaText[][] = [];
	const asked: unknown[] = [];
	const screen = render(Formulas, { log, asked, ...props } as never);
	await settle();
	return { log, asked, screen };
}

async function click(key: number, id: string) {
	await userEvent.click(cell(key, id));
	await settle();
}
/** Types in the focused place. `[` and `{` are written two times for the keyboard of the test. */
async function type(value: string) {
	await userEvent.keyboard(value.replace(/[[{]/g, '$&$&'));
	await settle();
}
async function press(value: string) {
	await userEvent.keyboard(value);
	await settle();
}

const clipboard = (kind: 'copy' | 'paste', values: Record<string, string> = {}) => {
	const data = new DataTransfer();
	for (const [format, value] of Object.entries(values)) data.setData(format, value);
	document.activeElement!.dispatchEvent(
		new ClipboardEvent(kind, { clipboardData: data, bubbles: true, cancelable: true })
	);
	return data.getData('text/plain');
};

/** The point of the page for a point of the test frame. */
function point(target: Element) {
	const outer = window.frameElement!.getBoundingClientRect();
	const scale = outer.width / window.innerWidth;
	const box = target.getBoundingClientRect();
	return {
		x: outer.x + (box.x + box.width / 2) * scale,
		y: outer.y + (box.y + box.height / 2) * scale
	};
}
const protocol = () => cdp() as unknown as { send(m: string, p: unknown): Promise<unknown> };
async function drag(from: Element, to: Element) {
	const send = (kind: string, target: Element, buttons: number) =>
		protocol().send('Input.dispatchMouseEvent', {
			type: kind,
			...point(target),
			button: 'left',
			buttons,
			clickCount: 1
		});
	await send('mouseMoved', from, 0);
	await send('mousePressed', from, 1);
	await send('mouseMoved', to, 1);
	await frame();
	await send('mouseReleased', to, 0);
	await settle();
}
async function tap(target: Element) {
	await protocol().send('Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [point(target)]
	});
	await protocol().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await settle();
}

describe('Grid formulas: the values', () => {
	it('shows the values of a column formula, and the changes of the application', async () => {
		await mount();
		expect(column('total')).toEqual(['10', '40', '90', '160', '250', '360']);
		handle().formulas.setFormula(2, 'note', '=UPPER([name])');
		await settle();
		expect(text(2, 'note')).toBe('ITEM 2');
		expect(cell(2, 'note').getAttribute('data-formula')).toBe('cell');
		handle().formulas.setFormula(2, 'note', null);
		await settle();
		expect(text(2, 'note')).toBe('');
		expect(cell(2, 'note').hasAttribute('data-formula')).toBe(false);
	});

	it('shows an error with its reason', async () => {
		await mount();
		handle().formulas.setFormula(1, 'note', '=1/0');
		await settle();
		expect(text(1, 'note')).toBe('#DIV/0!');
		expect(cell(1, 'note').getAttribute('aria-invalid')).toBe('true');
		expect(cell(1, 'note').getAttribute('aria-description')).toBe('The formula divides by zero.');
		await click(1, 'note');
		expect(document.querySelector('.hkg-fbar-why')!.textContent).toBe(
			'The formula divides by zero.'
		);
		expect(await axeViolations()).toBe('');
	});

	it('shows a boolean of a formula in a box that does not change', async () => {
		await mount({ bar: false });
		const box = (key: number) => cell(key, 'big').querySelector<HTMLElement>('[role="checkbox"]')!;
		const checked = () => [1, 2, 3, 4, 5, 6].map((key) => box(key).getAttribute('aria-checked'));
		expect(checked()).toEqual(['false', 'false', 'false', 'true', 'true', 'true']);
		expect(box(1).getAttribute('aria-disabled')).toBe('true');
		// The box is disabled, and a user can press it all the same.
		await userEvent.click(box(1), { force: true });
		await settle();
		await press(' ');
		expect(checked()[0]).toBe('false');
		expect(handle().items()[0].big).toBe(false);
		expect(said().join(' ')).toContain('This box shows a formula');
		await press('{Enter}');
		expect(editor()!.value).toBe('=[qty]>3');
		await press('{Escape}');
		// A change of the value that the formula reads changes the box.
		handle().formulas.setFormula(1, 'qty', '=10');
		await settle();
		expect(checked()[0]).toBe('true');
	});

	it('sends the editor of values of the application to the editor of formulas', async () => {
		await mount({ bar: false });
		handle().grid.edit!.start(2, 'total');
		await settle();
		expect(editor()!.value).toBe('=[price]*[qty]');
		await press('{Escape}');
	});

	it('calculates again when a value changes', async () => {
		await mount();
		await click(2, 'price');
		await press('{F2}');
		await userEvent.keyboard('{Control>}a{/Control}100{Enter}');
		await settle();
		expect(text(2, 'total')).toBe('200');
	});
});

describe('Grid formulas: the editor', () => {
	it('suggests fields and functions, and saves with Enter', async () => {
		const { log } = await mount({ bar: false });
		await click(1, 'note');
		await type('=[pr');
		expect(options()).toEqual(['price']);
		await press('{Enter}');
		expect(editor()!.value).toBe('=[price]');
		await type('+SU');
		expect(options()[0]).toBe('SUM');
		await press('{Enter}');
		await type('[qty])');
		expect(await axeViolations()).toBe('');
		await press('{Enter}');
		expect(editor()).toBeNull();
		expect(handle().formulas.formula(1, 'note')).toBe('=[price]+SUM([qty])');
		expect(text(1, 'note')).toBe('11');
		expect(focused()).toBe('note 2');
		expect(log).toEqual([[{ key: 1, field: 'note', formula: '=[price]+SUM([qty])' }]]);
	});

	it('marks the cells of each reference with the color of its text', async () => {
		await mount({ bar: false });
		await click(1, 'note');
		await type('=[price]+[qty#2]');
		expect(cell(1, 'price').getAttribute('data-formula-ref')).toBe('0');
		expect(cell(2, 'qty').getAttribute('data-formula-ref')).toBe('1');
		expect(cell(2, 'price').hasAttribute('data-formula-ref')).toBe(false);
		await press('{Escape}');
		expect(all('[data-formula-ref]')).toHaveLength(0);
		expect(focused()).toBe('note 1');
		expect(handle().formulas.formula(1, 'note')).toBeUndefined();
	});

	it('keeps a formula that is not correct open, with the reason', async () => {
		await mount({ bar: false });
		await click(1, 'note');
		await type('=1+');
		await press('{Enter}');
		expect(editor()).not.toBeNull();
		expect(editor()!.getAttribute('aria-invalid')).toBe('true');
		expect(said().join(' ')).toContain('The formula is not correct');
		await press('{Escape}');
		expect(editor()).toBeNull();
		expect(text(1, 'note')).toBe('');
	});

	it('takes a cell with a click and a range with a drag', async () => {
		await mount({ bar: false });
		await click(1, 'note');
		await type('=SUM(');
		await click(3, 'price');
		expect(editor()!.value).toBe('=SUM([price#3]');
		// A second click right after the first one takes its place.
		await click(2, 'price');
		expect(editor()!.value).toBe('=SUM([price#2]');
		await type(',');
		await drag(cell(4, 'qty'), cell(6, 'qty'));
		expect(editor()!.value).toBe('=SUM([price#2],[qty#4]:[qty#6]');
		await type(')');
		await press('{Enter}');
		expect(text(1, 'note')).toBe('35');
	});

	it('takes cells with the arrow keys, and changes a reference with F4', async () => {
		await mount({ bar: false });
		await click(2, 'note');
		await type('=');
		await press('{ArrowLeft}');
		expect(editor()!.value).toBe('=[total]');
		await press('{ArrowLeft}');
		expect(editor()!.value).toBe('=[qty]');
		await press('{F4}');
		expect(editor()!.value).toBe('=[qty#$2]');
		await press('{F4}');
		expect(editor()!.value).toBe('=[qty]');
		await type('+');
		await press('{ArrowUp}');
		await press('{ArrowLeft}');
		expect(editor()!.value).toBe('=[qty]+[total#1]');
		await press('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
		expect(editor()!.value).toBe('=[qty]+[total#1]:[total#3]');
		await press('{Escape}');
	});

	it('takes the place of the value editor when the text starts with "="', async () => {
		await mount({ bar: false });
		await click(3, 'qty');
		await press('{F2}');
		await userEvent.keyboard('{Control>}a{/Control}');
		await type('=2+3');
		await press('{Enter}');
		expect(handle().formulas.formula(3, 'qty')).toBe('=2+3');
		expect(text(3, 'qty')).toBe('5');
		expect(text(3, 'total')).toBe('150');
	});

	it('opens with a double click on a cell with a formula', async () => {
		await mount({ bar: false });
		await userEvent.dblClick(cell(2, 'total'));
		await settle();
		expect(editor()!.value).toBe('=[price]*[qty]');
		expect(all('[data-grid-editor]')).toHaveLength(1);
		await press('{Escape}');
	});

	it('refuses a plain value on a column with a formula', async () => {
		await mount({ bar: false });
		await click(2, 'total');
		await press('{F2}');
		await userEvent.keyboard('{Control>}a{/Control}999{Enter}');
		await settle();
		expect(editor()!.getAttribute('aria-invalid')).toBe('true');
		expect(said().join(' ')).toContain('The column has a formula');
		await press('{Escape}');
		expect(text(2, 'total')).toBe('40');
	});

	it('removes a formula with Delete, and gets it back with undo', async () => {
		const { log } = await mount({ bar: false });
		await click(1, 'note');
		await type('=2*3');
		await press('{Enter}');
		await click(1, 'note');
		await press('{Delete}');
		expect(handle().formulas.formula(1, 'note')).toBeUndefined();
		expect(text(1, 'note')).toBe('');
		await press('{Control>}z{/Control}');
		expect(handle().formulas.formula(1, 'note')).toBe('=2*3');
		expect(text(1, 'note')).toBe('6');
		await press('{Control>}z{/Control}');
		expect(handle().formulas.formula(1, 'note')).toBeUndefined();
		expect(log.map((changes) => changes[0].formula)).toEqual(['=2*3', null, '=2*3', null]);
	});
});

describe('Grid formulas: copy, paste and fill', () => {
	it('moves the references of the same row with a paste', async () => {
		await mount({ bar: false });
		handle().formulas.setFormula(1, 'note', '=[qty]+[price#$6]');
		await settle();
		await click(1, 'note');
		const copied = clipboard('copy');
		expect(copied).toBe('61');
		await click(3, 'note');
		clipboard('paste', { 'text/plain': copied });
		await settle();
		expect(handle().formulas.formula(3, 'note')).toBe('=[qty]+[price#$6]');
		expect(text(3, 'note')).toBe('63');
		await press('{Control>}z{/Control}');
		expect(handle().formulas.formula(3, 'note')).toBeUndefined();
	});

	it('moves the rows of a reference with the fill handle', async () => {
		await mount({ bar: false });
		handle().formulas.setFormula(1, 'note', '=[price#1]*2');
		await settle();
		await click(1, 'note');
		await drag(document.querySelector('.hkg-fh:not([data-extend])')!, cell(3, 'note'));
		expect(handle().formulas.formula(2, 'note')).toBe('=[price#2]*2');
		expect(handle().formulas.formula(3, 'note')).toBe('=[price#3]*2');
		expect(column('note').slice(0, 3)).toEqual(['20', '40', '60']);
		await press('{Control>}z{/Control}');
		expect(column('note').slice(0, 3)).toEqual(['20', '', '']);
	});
});

describe('Grid formulas: the formula bar', () => {
	it('shows the focused cell, and writes its formula', async () => {
		const { log } = await mount();
		await click(2, 'price');
		expect(barName()).toBe('Price, Item 2');
		expect(barInput().value).toBe('20');
		await userEvent.fill(barInput(), '=[qty]*100');
		await settle();
		expect(button('Accept').disabled).toBe(false);
		await press('{Enter}');
		expect(handle().formulas.formula(2, 'price')).toBe('=[qty]*100');
		expect(text(2, 'price')).toBe('200');
		expect(focused()).toBe('price 3');
		expect(log).toHaveLength(1);
		expect(await axeViolations()).toBe('');
	});

	it('writes the formula of the whole column', async () => {
		const { log } = await mount();
		await click(3, 'total');
		expect(barInput().value).toBe('=[price]*[qty]');
		await userEvent.fill(barInput(), '=[price]*[qty]*2');
		await settle();
		const box = document.querySelector('.hkg-fbar [role="checkbox"]')!;
		expect(box.getAttribute('aria-checked')).toBe('true');
		await userEvent.click(button('Accept'));
		await settle();
		expect(handle().formulas.columnFormula('total')).toBe('=[price]*[qty]*2');
		expect(column('total')).toEqual(['20', '80', '180', '320', '500', '720']);
		expect(log).toEqual([[{ field: 'total', formula: '=[price]*[qty]*2' }]]);
		await click(1, 'total');
		await press('{Control>}z{/Control}');
		expect(column('total')).toEqual(['10', '40', '90', '160', '250', '360']);
	});

	it('takes the text back with Escape, and saves a plain value', async () => {
		await mount();
		await click(1, 'name');
		await userEvent.click(barInput());
		await type('zzz');
		await press('{Escape}');
		expect(barInput().value).toBe('Item 1');
		expect(focused()).toBe('name 1');
		await userEvent.fill(barInput(), 'Pencil');
		await press('{Enter}');
		expect(text(1, 'name')).toBe('Pencil');
		expect(handle().items()[0].name).toBe('Pencil');
	});

	it('has buttons for the editor of a cell, for a screen without keys', async () => {
		await mount();
		await click(1, 'note');
		await type('=7*6');
		expect(barInput().value).toBe('=7*6');
		await userEvent.click(button('Accept'));
		await settle();
		expect(editor()).toBeNull();
		expect(text(1, 'note')).toBe('42');
		expect(button('Accept').disabled).toBe(true);
		expect(button('Cancel').disabled).toBe(true);
	});

	it('keeps its height, so that the grid does not move', async () => {
		await mount();
		handle().formulas.setFormula(2, 'note', '=1/0');
		await settle();
		const bar = document.querySelector('.hkg-fbar')!;
		const height = () => bar.getBoundingClientRect().height;
		await click(1, 'note');
		const before = height();
		await click(2, 'note');
		expect(height()).toBe(before);
		await type('=1');
		expect(height()).toBe(before);
		await press('{Escape}');
		await userEvent.click(barInput());
		await type('1');
		expect(height()).toBe(before);
		await press('{Escape}');
	});

	it('speaks Spanish', async () => {
		await mount({ locale: 'es-AR' });
		handle().formulas.setFormula(1, 'note', '=1/0');
		await settle();
		await click(1, 'note');
		expect(document.querySelector('.hkg-fbar')!.getAttribute('aria-label')).toBe(
			'Barra de fórmulas'
		);
		expect(cell(1, 'note').getAttribute('aria-description')).toBe('La fórmula divide por cero.');
	});
});

describe('Grid formulas: touch', () => {
	it('opens with two taps and takes a cell with a tap', async () => {
		await mount({ bar: false });
		await protocol().send('Emulation.setTouchEmulationEnabled', { enabled: true });
		try {
			await tap(cell(2, 'total'));
			await tap(cell(2, 'total'));
			expect(editor()!.value).toBe('=[price]*[qty]');
			await type('+');
			await tap(cell(4, 'qty'));
			expect(editor()!.value).toBe('=[price]*[qty]+[qty#4]');
			await press('{Escape}');
		} finally {
			await protocol().send('Emulation.setTouchEmulationEnabled', { enabled: false });
		}
	});
});

describe('Grid formulas: agent tools', () => {
	const run = async (tools: GridTool[], name: string, input = {}) =>
		(await tools.find((t) => t.name === `products_${name}`)!.execute(input)) as Record<
			string,
			unknown
		>;

	it('reads the formulas', async () => {
		await mount();
		handle().formulas.setFormula(1, 'note', '=[price]*2');
		expect(await run(handle().tools('read'), 'formulas', { keys: [1, 2] })).toMatchObject({
			ok: true,
			cells: [{ key: 1, column: 'note', formula: '=[price]*2', value: 20 }],
			columns: expect.arrayContaining([
				{ column: 'total', field: 'total', formula: '=[price]*[qty]' }
			])
		});
		expect(
			handle()
				.tools('read')
				.map((t) => t.name)
		).not.toContain('products_set_formulas');
	});

	it('does not let the tool of edits put a value over a formula', async () => {
		const { asked } = await mount();
		expect(
			await run(handle().tools(), 'edit', { changes: [{ key: 2, column: 'total', value: 1 }] })
		).toMatchObject({ ok: false });
		expect(asked).toHaveLength(0);
		expect(handle().items()[1].total).toBe(0);
	});

	it('writes a formula after the user confirms', async () => {
		const { asked, log } = await mount();
		expect(
			await run(handle().tools(), 'set_formulas', {
				changes: [{ key: 2, column: 'note', formula: '=[qty]*3' }]
			})
		).toMatchObject({ ok: true, changed: 1, values: [{ key: 2, value: 6 }] });
		expect(asked).toEqual([[{ key: 2, column: 'note', value: '=[qty]*3' }]]);
		await settle();
		expect(text(2, 'note')).toBe('6');
		expect(log).toHaveLength(1);
	});

	it('writes nothing without the confirmation, or with a wrong formula', async () => {
		const { asked } = await mount({ answer: false });
		const set = (change: object) =>
			run(handle().tools(), 'set_formulas', {
				changes: [{ key: 2, column: 'note', formula: '=1', ...change }]
			});
		expect(await set({})).toMatchObject({ ok: false });
		expect(asked).toHaveLength(1);
		for (const wrong of [{ formula: '=1+' }, { formula: '1' }, { key: 99 }, { column: 'nope' }])
			expect(await set(wrong)).toMatchObject({ ok: false });
		// The user is not asked about a change that cannot be done.
		expect(asked).toHaveLength(1);
		expect(handle().formulas.formula(2, 'note')).toBeUndefined();
	});
});
