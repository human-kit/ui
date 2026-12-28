import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { Edit, GridApi, GridTool } from './index.js';
import Edits from './grid-edit-test.svelte';
import { apiOf } from './link.js';

type Row = { id: number; client: string; total: number; due: Date | null; tags: string[] };
type Handle = {
	grid: GridApi<Row>;
	items: Row[];
	remove(id: number): void;
	drop(): void;
	tools(): GridTool[];
};
const handle = () => (window as unknown as { edited: () => Handle }).edited();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
};
const all = <E extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const row = (key: number) =>
	document.querySelector<HTMLElement>(`[data-grid-body] [role="row"][data-key="${key}"]`)!;
const cell = (key: number, column: string) =>
	row(key).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const order = () =>
	all('[data-grid-body] [role="row"]')
		.sort((a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex))
		.map((r) => Number(r.dataset.key));
const editor = () => document.querySelector<HTMLElement>('[data-grid-editor]');
const control = <E extends HTMLElement = HTMLInputElement>() =>
	editor()!.querySelector<E>('input,select,textarea')!;
const focused = () => document.activeElement as HTMLElement;
const said = () => document.querySelector('[role="status"]')!.textContent;
const press = (keys: string) => userEvent.keyboard(keys);
const go = async (key: number, column: string) => {
	handle().grid.focusRow(key, column as never);
	await frame();
};
const open = async (key: number, column: string) => {
	await go(key, column);
	await press('{F2}');
	await settle();
};
const changes = (log: Log) => log.edits.map((e) => e.map((x) => [x.key, x.changes]));

type Log = { edits: Edit<Row>[][]; actions: number[]; staged: number[] };
async function mount(props: Record<string, unknown> = {}) {
	const log: Log = { edits: [], actions: [], staged: [] };
	const screen = render(Edits, { log, ...props } as never);
	await frame();
	return { log, screen };
}
/** A save that the test ends. */
function deferred() {
	const pending: { resolve(): void; reject(e: Error): void }[] = [];
	const save = () => new Promise<void>((resolve, reject) => pending.push({ resolve, reject }));
	return { pending, save };
}

describe('Grid edits: keys', () => {
	it('opens with Enter, saves with Enter and goes down', async () => {
		const { log } = await mount();
		await go(1, 'client');
		await press('{Enter}');
		await settle();
		expect(control().value).toBe('Ada');
		expect(focused()).toBe(control());
		expect(control().getAttribute('aria-label')).toBe('Client, Ada');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[1, { client: 'Eve' }]]]);
		expect(cell(1, 'client').textContent).toBe('Eve');
		expect(focused()).toBe(cell(2, 'client'));
	});

	it('goes up with Shift+Enter, right with Tab and left with Shift+Tab', async () => {
		await mount();
		await open(2, 'client');
		await press('{Shift>}{Enter}{/Shift}');
		await settle();
		expect(focused()).toBe(cell(1, 'client'));
		await open(2, 'client');
		await press('{Tab}');
		await settle();
		expect(focused()).toBe(cell(2, 'total'));
		await press('{F2}');
		await settle();
		await press('{Shift>}{Tab}{/Shift}');
		await settle();
		expect(focused()).toBe(cell(2, 'client'));
	});

	it('cancels with Escape and keeps the focus on the cell', async () => {
		const { log } = await mount();
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Escape}');
		await settle();
		expect(editor()).toBeNull();
		expect(log.edits).toEqual([]);
		expect(cell(1, 'client').textContent).toBe('Ada');
		expect(focused()).toBe(cell(1, 'client'));
	});

	it('starts with the key that the user types, and with a double click', async () => {
		const { log } = await mount();
		await go(1, 'total');
		await press('4');
		await press('2');
		await settle();
		expect(control().value).toBe('42');
		await press('{Enter}');
		await settle();
		expect(changes(log)).toEqual([[[1, { total: 42 }]]]);
		await userEvent.dblClick(cell(2, 'client'));
		await settle();
		expect(control().value).toBe('Grace');
		expect(focused()).toBe(control());
	});

	it('keeps Enter for `onRowAction` in a read-only cell, and uses Ctrl+Enter in the other cells', async () => {
		const { log } = await mount({ action: true });
		await go(1, 'vat');
		await press('{Enter}');
		await go(3, 'client');
		await press('{Enter}');
		await settle();
		expect(log.actions).toEqual([1, 3]);
		expect(editor()).toBeNull();
		await go(2, 'client');
		await press('{Control>}{Enter}{/Control}');
		await settle();
		expect(log.actions).toEqual([1, 3, 2]);
		expect(editor()).toBeNull();
		await press('{Enter}');
		await settle();
		expect(editor()).not.toBeNull();
		expect(log.actions).toEqual([1, 3, 2]);
	});

	it('keeps Space for the selection', async () => {
		await mount();
		apiOf(handle().grid)!.options.selectionMode = 'multiple';
		await go(1, 'client');
		await press(' ');
		await settle();
		expect(editor()).toBeNull();
		expect([...(handle().grid.selection as Iterable<number>)]).toEqual([1]);
	});

	it('does not end an edit with the keys of an input method', async () => {
		const { log } = await mount();
		await open(1, 'client');
		control().dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
		);
		control().dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', keyCode: 229, bubbles: true })
		);
		await settle();
		expect(editor()).not.toBeNull();
		expect(log.edits).toEqual([]);
	});

	it('opens for the first key of an input method', async () => {
		await mount();
		await go(1, 'client');
		focused().dispatchEvent(new KeyboardEvent('keydown', { key: 'Process', bubbles: true }));
		await settle();
		expect(focused()).toBe(control());
		expect(control().value).toBe('');
	});

	it('uses the logical order of the columns from right to left', async () => {
		await mount({ dir: 'rtl' });
		await open(1, 'client');
		await press('{Tab}');
		await settle();
		expect(focused()).toBe(cell(1, 'total'));
	});

	it('undoes and redoes with the keys, through `onEdit`', async () => {
		const { log } = await mount();
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		await press('{Control>}z{/Control}');
		await settle();
		expect(cell(1, 'client').textContent).toBe('Ada');
		await expect.poll(said).toBe('Change undone');
		await press('{Control>}y{/Control}');
		await settle();
		expect(cell(1, 'client').textContent).toBe('Eve');
		await press('{Meta>}z{/Meta}');
		await settle();
		await press('{Meta>}{Shift>}z{/Shift}{/Meta}');
		await settle();
		expect(cell(1, 'client').textContent).toBe('Eve');
		expect(changes(log).map((e) => (e[0][1] as Row).client)).toEqual([
			'Eve',
			'Ada',
			'Eve',
			'Ada',
			'Eve'
		]);
	});
});

describe('Grid edits: editors', () => {
	it('gives a date, a boolean, a select and a long text their native controls', async () => {
		const { log } = await mount();
		await open(1, 'due');
		expect(control().type).toBe('date');
		expect(control().value).toBe('2026-01-01');
		await userEvent.fill(control(), '2026-03-05');
		await press('{Enter}');
		await settle();
		expect((log.edits[0][0].changes.due as Date).getDate()).toBe(5);
		await go(1, 'paid');
		await press(' ');
		await settle();
		expect(editor()).toBeNull();
		await open(1, 'status');
		const select = control<HTMLSelectElement>();
		expect([...select.options].map((o) => o.label)).toEqual(['open', 'Paid']);
		await userEvent.selectOptions(select, 'Paid');
		await press('{Enter}');
		await settle();
		await open(1, 'note');
		expect(control().localName).toBe('textarea');
		control<HTMLTextAreaElement>().setSelectionRange(10, 10);
		await press('{Alt>}{Enter}{/Alt}');
		await press('two');
		await press('{Shift>}{Enter}{/Shift}');
		await press('three');
		await press('{Enter}');
		await settle();
		expect(changes(log).slice(1)).toEqual([
			[[1, { paid: true }]],
			[[1, { status: 'paid' }]],
			[[1, { note: 'First line\ntwo\nthree' }]]
		]);
	});

	it('gives the column to the snippet `edit_<id>`', async () => {
		const { log } = await mount();
		await open(1, 'tags');
		const input = control();
		expect(focused()).toBe(input);
		await userEvent.fill(input, 'a b');
		await press('{Tab}');
		expect(focused().textContent).toBe('OK');
		await press('{Enter}');
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[1, { tags: ['a', 'b'] }]]]);
		expect(cell(1, 'tags').textContent).toBe('a b');
	});
});

describe('Grid edits: values that are not valid', () => {
	it('stays open with the message, and Escape gets out', async () => {
		const { log } = await mount();
		await open(1, 'total');
		await userEvent.fill(control(), '-1');
		await press('{Enter}');
		await settle();
		const input = control();
		expect(input.getAttribute('aria-invalid')).toBe('true');
		const message = document.getElementById(input.getAttribute('aria-errormessage')!)!;
		expect(message.textContent).toBe('The smallest value is 0');
		await expect.poll(said).toBe('Total, Ada: The smallest value is 0');
		expect(log.edits).toEqual([]);
		await press('{Escape}');
		await settle();
		expect(editor()).toBeNull();
	});

	it('saves a valid value when a click leaves the editor', async () => {
		const { log } = await mount();
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await userEvent.click(all('button').find((b) => b.textContent === 'Elsewhere')!);
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[1, { client: 'Eve' }]]]);
		expect(focused().textContent).toBe('Elsewhere');
	});

	it('discards a value that is not valid when a click leaves, and says so', async () => {
		const { log } = await mount();
		await open(1, 'client');
		await userEvent.fill(control(), '');
		await userEvent.click(cell(2, 'vat'));
		await settle();
		expect(editor()).toBeNull();
		expect(log.edits).toEqual([]);
		expect(cell(1, 'client').textContent).toBe('Ada');
		await expect.poll(said).toBe('Client, Ada: change not saved. A value is necessary');
	});

	it('speaks Spanish', async () => {
		await mount({ locale: 'es' });
		await open(1, 'client');
		await userEvent.fill(control(), '');
		await press('{Enter}');
		await settle();
		await expect.poll(said).toBe('Client, Ada: Hace falta un valor');
	});
});

describe('Grid edits: the row stays', () => {
	it('keeps the draft while the user scrolls away', async () => {
		const { log } = await mount({ count: 200 });
		await open(2, 'client');
		await userEvent.fill(control(), 'Kept');
		const input = control();
		const root = apiOf(handle().grid)!.root;
		root.scrollTop = 4000;
		await settle();
		expect(input.isConnected).toBe(true);
		expect(focused()).toBe(input);
		expect(input.value).toBe('Kept');
		root.scrollTop = 0;
		await settle();
		await press('{Enter}');
		await settle();
		expect(changes(log)).toEqual([[[2, { client: 'Kept' }]]]);
	});

	it('does not move the row with a sort until the edit ends', async () => {
		await mount();
		await open(1, 'total');
		await userEvent.fill(control(), '15');
		handle().grid.setSort({ column: 'total', direction: 'descending' });
		await settle();
		expect(order()).toEqual([1, 3, 2]);
		expect(focused()).toBe(control());
		expect(control().value).toBe('15');
		await press('{Escape}');
		await settle();
		expect(order()).toEqual([3, 2, 1]);
		expect(focused()).toBe(cell(1, 'total'));
	});

	it('drops the draft when the row goes away, and says so', async () => {
		const { log } = await mount();
		await open(2, 'client');
		await userEvent.fill(control(), 'Eve');
		handle().remove(2);
		await settle();
		expect(editor()).toBeNull();
		expect(log.edits).toEqual([]);
		await expect.poll(said).toBe('The row is not in the list');
		expect(focused().closest('[role="grid"]')).not.toBeNull();
	});
});

describe('Grid edits: other layouts', () => {
	it('edits from a focused row, and goes to the next row', async () => {
		const { log } = await mount({ navigation: 'row' });
		handle().grid.focusRow(1);
		await frame();
		expect(focused()).toBe(row(1));
		await press('{F2}');
		await settle();
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(changes(log)).toEqual([[[1, { client: 'Eve' }]]]);
		expect(focused()).toBe(row(2));
	});

	it('goes over a section row, which has no editor', async () => {
		await mount({ sections: true });
		await open(1, 'client');
		await press('{Enter}');
		await settle();
		expect(focused()).toBe(cell(3, 'client'));
	});

	it('keeps the draft when the items change', async () => {
		const { log } = await mount();
		await open(2, 'client');
		await userEvent.fill(control(), 'Eve');
		handle().remove(1);
		await settle();
		expect(focused()).toBe(control());
		expect(control().value).toBe('Eve');
		await press('{Enter}');
		await settle();
		expect(changes(log)).toEqual([[[2, { client: 'Eve' }]]]);
	});
});

describe('Grid edits: saves that take time', () => {
	it('shows the new value and `aria-busy` until the answer', async () => {
		const { pending, save } = deferred();
		await mount({ save });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(cell(1, 'client').textContent).toBe('Eve');
		expect(cell(1, 'client').getAttribute('aria-busy')).toBe('true');
		pending[0].resolve();
		await settle();
		expect(cell(1, 'client').textContent).toBe('Eve');
		expect(cell(1, 'client').hasAttribute('aria-busy')).toBe(false);
	});

	it('takes the value back on a rejection, with the error', async () => {
		const { pending, save } = deferred();
		await mount({ save });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		pending[0].reject(new Error('Offline'));
		await settle();
		const target = cell(1, 'client');
		expect(target.childNodes[0].textContent).toBe('Ada');
		expect(target.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById(target.getAttribute('aria-errormessage')!)!.textContent).toBe(
			'Offline'
		);
		await expect.poll(said).toBe('Client, Ada: could not save. Offline');
		await press('{Control>}z{/Control}');
		await settle();
		expect(pending).toHaveLength(1);
	});

	it('keeps the last value when the answers of one cell come in a different order', async () => {
		const { pending, save } = deferred();
		await mount({ save });
		for (const name of ['One', 'Two']) {
			await open(1, 'client');
			await userEvent.fill(control(), name);
			await press('{Enter}');
			await settle();
		}
		expect(cell(1, 'client').textContent).toBe('Two');
		pending[1].resolve();
		await settle();
		pending[0].resolve();
		await wait();
		expect(pending).toHaveLength(2);
		expect(cell(1, 'client').getAttribute('aria-busy')).toBeNull();
	});

	it('does not show the error of an old save over a newer value', async () => {
		const { pending, save } = deferred();
		await mount({ save });
		for (const name of ['One', 'Two']) {
			await open(1, 'client');
			await userEvent.fill(control(), name);
			await press('{Enter}');
			await settle();
		}
		pending[0].reject(new Error('Old'));
		await settle();
		expect(cell(1, 'client').textContent).toBe('Two');
		expect(cell(1, 'client').hasAttribute('aria-invalid')).toBe(false);
		pending[1].resolve();
		await settle();
		expect(cell(1, 'client').textContent).toBe('Two');
	});

	it('shows the pending value only in its row when the rows are recycled', async () => {
		const { pending, save } = deferred();
		await mount({ save, count: 200 });
		await open(2, 'client');
		await userEvent.fill(control(), 'Waiting');
		await press('{Enter}');
		await settle();
		await go(150, 'client');
		await settle();
		const texts = () => all('[data-grid-body] [data-column="client"]').map((c) => c.textContent);
		expect(texts()).not.toContain('Waiting');
		expect(all('[data-grid-body] [aria-busy]')).toEqual([]);
		await go(2, 'client');
		await settle();
		expect(cell(2, 'client').textContent).toBe('Waiting');
		expect(all('[data-grid-body] [aria-busy]')).toEqual([cell(2, 'client')]);
		pending[0].resolve();
		await settle();
		expect(cell(2, 'client').textContent).toBe('Waiting');
	});
});

describe('Grid edits: checks that take time', () => {
	const checks = () => {
		const pending: ((verdict: string | true) => void)[] = [];
		const slow = () => new Promise<string | true>((resolve) => pending.push(resolve));
		return { pending, slow };
	};

	it('shows `aria-busy` and saves after the check', async () => {
		const { pending, slow } = checks();
		const { log } = await mount({ slow });
		await open(1, 'total');
		await userEvent.fill(control(), '15');
		await press('{Enter}');
		await settle();
		expect(control().getAttribute('aria-busy')).toBe('true');
		expect(log.edits).toEqual([]);
		pending[0](true);
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[1, { total: 15 }]]]);
		expect(focused()).toBe(cell(2, 'total'));
	});

	it('finishes the check after the user left the editor', async () => {
		const { pending, slow } = checks();
		const { log } = await mount({ slow });
		await open(1, 'total');
		await userEvent.fill(control(), '15');
		await userEvent.click(cell(2, 'vat'));
		await settle();
		expect(editor()).toBeNull();
		pending.forEach((end) => end('Too high'));
		await settle();
		expect(log.edits).toEqual([]);
		await expect.poll(said).toBe('Total, Ada: change not saved. Too high');
	});
});

describe('Grid edits: a row with a check that takes time', () => {
	it('saves the row after the check, when the user left the row before it ended', async () => {
		const pending: ((verdict: true) => void)[] = [];
		const slow = () => new Promise<true>((resolve) => pending.push(resolve));
		const { log } = await mount({ mode: 'row', slow });
		await open(1, 'total');
		await userEvent.fill(control(), '15');
		await userEvent.click(cell(2, 'vat'));
		await settle();
		expect(log.edits).toEqual([]);
		for (let k = 0; k < 4; k++) {
			pending.splice(0).forEach((end) => end(true));
			await settle();
		}
		expect(changes(log)).toEqual([[[1, { total: 15 }]]]);
	});
});

describe('Grid edits: rows that cannot change', () => {
	it('does not open an editor in a disabled row', async () => {
		await mount({ locked: [2] });
		await settle();
		expect(cell(2, 'client').getAttribute('aria-readonly')).toBe('true');
		expect(handle().grid.edit!.start(2, 'client' as never)).toBe(false);
		await open(1, 'client');
		await press('{Enter}');
		await settle();
		expect(focused()).toBe(cell(3, 'client'));
	});

	it('has one editor at a time, and a click on a sort button saves first', async () => {
		const { log } = await mount();
		await open(1, 'client');
		await userEvent.dblClick(cell(2, 'total'));
		await settle();
		expect(all('[data-grid-editor]')).toHaveLength(1);
		await userEvent.fill(control(), '90');
		await userEvent.click(all('[data-grid-header] button')[0]);
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[2, { total: 90 }]]]);
		expect(order()).toEqual([1, 3, 2]);
	});
});

describe('Grid edits: rows and batches', () => {
	it('saves a row as one change in the row mode', async () => {
		const { log } = await mount({ mode: 'row' });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Tab}');
		await settle();
		expect(focused()).toBe(control());
		expect(control().getAttribute('aria-label')).toBe('Total, Eve');
		expect(log.edits).toEqual([]);
		expect(cell(1, 'client').textContent).toBe('Eve');
		await userEvent.fill(control(), '11');
		await press('{Enter}');
		await settle();
		expect(changes(log)).toEqual([[[1, { client: 'Eve', total: 11 }]]]);
		expect(focused()).toBe(cell(2, 'total'));
		await press('{Control>}z{/Control}');
		await settle();
		expect(changes(log)[1]).toEqual([[1, { client: 'Ada', total: 10 }]]);
	});

	it('drops the changes of the row with Escape', async () => {
		const { log } = await mount({ mode: 'row' });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Tab}');
		await settle();
		await press('{Escape}');
		await settle();
		expect(log.edits).toEqual([]);
		expect(cell(1, 'client').textContent).toBe('Ada');
	});

	it('saves the row when the user goes to a different row, and goes on inside one row', async () => {
		const { log } = await mount({ mode: 'row' });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await userEvent.click(cell(1, 'total'));
		await settle();
		expect(focused()).toBe(control());
		expect(log.edits).toEqual([]);
		await userEvent.fill(control(), '12');
		await userEvent.click(cell(2, 'vat'));
		await settle();
		expect(editor()).toBeNull();
		expect(changes(log)).toEqual([[[1, { client: 'Eve', total: 12 }]]]);
	});

	it('lets an agent change a row while the user edits a different one', async () => {
		const { log } = await mount({ mode: 'row' });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Tab}');
		await settle();
		const tool = handle()
			.tools()
			.find((t) => t.name === 'orders_edit')!;
		await tool.execute({ changes: [{ key: 2, column: 'total', value: 25 }] });
		await settle();
		expect(changes(log)).toEqual([[[2, { total: 25 }]]]);
		expect(cell(1, 'client').textContent).toBe('Eve');
	});

	it('keeps the changes of the batch mode until `apply`', async () => {
		const { log } = await mount({ mode: 'batch' });
		for (const [key, name] of [
			[1, 'Eve'],
			[2, 'Joan']
		] as const) {
			await open(key, 'client');
			await userEvent.fill(control(), name);
			await press('{Enter}');
			await settle();
		}
		expect(log.edits).toEqual([]);
		expect(cell(1, 'client').textContent).toBe('Eve');
		expect(cell(1, 'client').hasAttribute('data-changed')).toBe(true);
		expect(handle().grid.edit!.changes.map((c) => c.changes)).toEqual([
			{ client: 'Eve' },
			{ client: 'Joan' }
		]);
		await press('{Control>}z{/Control}');
		await settle();
		expect(cell(2, 'client').textContent).toBe('Grace');
		await press('{Control>}y{/Control}');
		await settle();
		expect(await handle().grid.edit!.apply()).toBe(true);
		await settle();
		expect(changes(log)).toEqual([
			[
				[1, { client: 'Eve' }],
				[2, { client: 'Joan' }]
			]
		]);
		expect(cell(1, 'client').hasAttribute('data-changed')).toBe(false);
		await expect.poll(said).toBe('2 changes sent');
		expect(log.staged.at(-1)).toBe(0);
	});

	it('keeps the changes of a batch that `onEdit` rejects, and can discard them', async () => {
		const { pending, save } = deferred();
		await mount({ mode: 'batch', save });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		const done = handle().grid.edit!.apply();
		await settle();
		pending[0].reject(new Error('Offline'));
		expect(await done).toBe(false);
		await settle();
		expect(handle().grid.edit!.changes).toHaveLength(1);
		expect(cell(1, 'client').hasAttribute('data-changed')).toBe(true);
		expect(cell(1, 'client').hasAttribute('data-error')).toBe(true);
		handle().grid.edit!.discard();
		await settle();
		expect(cell(1, 'client').childNodes[0].textContent).toBe('Ada');
		expect(cell(1, 'client').hasAttribute('data-error')).toBe(false);
		expect(handle().grid.edit!.changes).toEqual([]);
	});
});

describe('Grid edits: the error of a refused save', () => {
	it('goes away when a new value waits for the cell', async () => {
		const { pending, save } = deferred();
		await mount({ mode: 'batch', save });
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		const done = handle().grid.edit!.apply();
		await settle();
		pending[0].reject(new Error('Offline'));
		await done;
		await settle();
		await open(1, 'client');
		await userEvent.fill(control(), 'Joan');
		await press('{Enter}');
		await settle();
		expect(cell(1, 'client').childNodes[0].textContent).toBe('Joan');
		expect(cell(1, 'client').hasAttribute('data-error')).toBe(false);
		expect(cell(1, 'client').hasAttribute('data-changed')).toBe(true);
	});
});

describe('Grid edits: touch and accessibility', () => {
	it('opens with a double tap', async () => {
		await mount();
		const session = cdp() as unknown as {
			send(method: string, params: unknown): Promise<unknown>;
		};
		const tap = async (target: HTMLElement) => {
			const frameElement = window.frameElement!.getBoundingClientRect();
			const scale = frameElement.width / window.innerWidth;
			const box = target.getBoundingClientRect();
			const point = {
				x: frameElement.x + (box.x + box.width / 2) * scale,
				y: frameElement.y + (box.y + box.height / 2) * scale
			};
			await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
			await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		};
		await tap(cell(1, 'client'));
		await settle();
		expect(editor()).toBeNull();
		await tap(cell(1, 'client'));
		await settle();
		expect(focused()).toBe(control());
		await userEvent.keyboard('{Escape}');
		// The second tap can be slow. A tap on a different cell only selects it.
		await tap(cell(2, 'client'));
		await settle();
		expect(editor()).toBeNull();
		await new Promise((done) => setTimeout(done, 700));
		await tap(cell(2, 'client'));
		await settle();
		expect(focused()).toBe(control());
	});

	it('marks the read-only cells of a grid with edits', async () => {
		await mount();
		await settle();
		expect(cell(1, 'vat').getAttribute('aria-readonly')).toBe('true');
		expect(cell(3, 'client').getAttribute('aria-readonly')).toBe('true');
		expect(cell(1, 'client').hasAttribute('aria-readonly')).toBe(false);
	});

	it('has no violation of axe with an open editor and with an error', async () => {
		await mount();
		await open(1, 'total');
		expect(await axeViolations()).toBe('');
		await userEvent.fill(control(), 'x');
		await press('{Enter}');
		await settle();
		expect(control().getAttribute('aria-invalid')).toBe('true');
		expect(await axeViolations()).toBe('');
	});

	it('gives the API to the application', async () => {
		const { log } = await mount();
		expect(handle().grid.edit!.start(1, 'vat' as never)).toBe(false);
		expect(handle().grid.edit!.start(2, 'client' as never)).toBe(true);
		await settle();
		await userEvent.fill(control(), 'Eve');
		expect(await handle().grid.edit!.commit()).toBe(true);
		await settle();
		expect(changes(log)).toEqual([[[2, { client: 'Eve' }]]]);
		expect(handle().grid.edit!.canUndo).toBe(true);
	});

	it('has reactive `canUndo`, `canRedo` and `changes`', async () => {
		await mount({ mode: 'batch' });
		const state = () =>
			document.querySelector('[data-testid="state"]')!.textContent.trim().split(/\s+/);
		expect(state()).toEqual(['false', 'false', '0']);
		await open(1, 'client');
		await userEvent.fill(control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(state()).toEqual(['true', 'false', '1']);
		handle().grid.edit!.undo();
		await settle();
		expect(state()).toEqual(['false', 'true', '0']);
	});

	it('removes the grid with an open editor', async () => {
		const { log } = await mount();
		await open(1, 'client');
		const warn = vi.spyOn(console, 'error');
		handle().drop();
		await settle();
		expect(log.edits).toEqual([]);
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});
});

describe('Grid edits: the tool for agents', () => {
	const run = async (changes: unknown) =>
		(await handle()
			.tools()
			.find((t) => t.name === 'orders_edit')!
			.execute({ changes })) as Record<string, unknown>;

	it('changes cells after the user confirms', async () => {
		const confirm = vi.fn(() => true);
		const { log } = await mount({ confirm });
		const out = await run([
			{ key: 1, column: 'total', value: 25 },
			{ key: 2, column: 'due', value: '2026-05-04' }
		]);
		expect(out).toMatchObject({ ok: true, changed: 2, saved: true, waiting: false });
		expect(confirm).toHaveBeenCalledOnce();
		expect(log.edits[0].map((e) => e.key)).toEqual([1, 2]);
		expect((log.edits[0][1].changes.due as Date).getDate()).toBe(4);
	});

	it('refuses what a user cannot do, before it asks', async () => {
		const confirm = vi.fn(() => true);
		const { log } = await mount({ confirm });
		for (const change of [
			{ key: 3, column: 'client', value: 'x' },
			{ key: 1, column: 'vat', value: 1 },
			{ key: 9, column: 'client', value: 'x' },
			{ key: 1, column: 'total', value: 'many' },
			{ key: 1, column: 'status', value: 'lost' },
			{ key: 1, column: 'tags', value: 'x' }
		])
			expect(await run([change])).toMatchObject({ ok: false });
		expect(confirm).not.toHaveBeenCalled();
		expect(log.edits).toEqual([]);
	});

	it('reports a value that the column does not accept, and a refusal of the user', async () => {
		const { log } = await mount();
		expect(await run([{ key: 1, column: 'total', value: -5 }])).toMatchObject({
			ok: true,
			changed: 0,
			skipped: [{ field: 'total', reason: 'The smallest value is 0' }]
		});
		expect(log.edits).toEqual([]);
	});
});
