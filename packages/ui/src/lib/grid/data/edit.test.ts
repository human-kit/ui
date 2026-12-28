import { describe, expect, it, vi } from 'vitest';
import { createEditor, type Edit, type StandardSchema } from './edit.js';

type Item = {
	id: number;
	name: string;
	total: number | null;
	big: bigint;
	active: boolean;
	at: Date;
	day: string;
	status: 'open' | 'paid';
	note: string | null;
};
const make = (): Item[] => [
	{
		id: 1,
		name: 'Ana',
		total: 10,
		big: BigInt(5),
		active: true,
		at: new Date(2024, 0, 5, 13, 30),
		day: '2024-01-05',
		status: 'open',
		note: 'a'
	},
	{
		id: 2,
		name: 'Bo',
		total: null,
		big: BigInt(6),
		active: false,
		at: new Date(2024, 1, 6),
		day: '2024-02-06',
		status: 'paid',
		note: null
	}
];

const columns = {
	name: { validate: (name: string) => name.trim().length > 0 || 'No name' },
	total: { min: 0, max: 1000000 },
	big: true,
	active: true,
	at: true,
	day: { type: 'date', min: '2024-01-01' },
	status: { options: ['open', { value: 'paid', label: 'Paid out' }] },
	note: { when: (row: Item) => row.id === 1 }
} as const;

/** An editor of rows that the test keeps as an application does. */
function setup(extra: { locale?: string } = {}) {
	let items = make();
	const calls: Edit<Item>[][] = [];
	const editor = createEditor(items, {
		columns,
		locale: 'en-US',
		...extra,
		onEdit(edits) {
			calls.push(edits);
			items = items.map((row) => {
				const found = edits.find((e) => e.key === row.id);
				return found ? { ...row, ...found.changes } : row;
			});
			editor.setItems(items);
		}
	});
	return { editor, calls, items: () => items };
}

async function type(
	editor: ReturnType<typeof setup>['editor'],
	index: number,
	field: keyof Item,
	text: string
) {
	const draft = editor.begin(index, field)!;
	draft.input(text);
	const result = await draft.commit();
	return result.ok ? items(editor, index, field) : (result.error ?? 'stale');
}
const items = (editor: ReturnType<typeof setup>['editor'], index: number, field: keyof Item) =>
	editor.value(index, field);

/** A promise that the test ends. */
function deferred() {
	let resolve!: () => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<void>((a, b) => {
		resolve = a;
		reject = b;
	});
	return { promise, resolve, reject };
}

describe('createEditor', () => {
	it('reads each type of value from text', async () => {
		const { editor } = setup();
		expect(await type(editor, 0, 'total', '1,234.5')).toBe(1234.5);
		expect(await type(editor, 0, 'total', ' 2e3 ')).toBe(2000);
		expect(await type(editor, 0, 'total', '')).toBe(null);
		expect(await type(editor, 0, 'total', '1,23')).toBe('Not a number');
		expect(await type(editor, 0, 'total', '-1')).toBe('The smallest value is 0');
		expect(await type(editor, 0, 'big', '12,345,678,901,234,567,890')).toBe(
			BigInt('12345678901234567890')
		);
		expect(await type(editor, 0, 'big', '1.5')).toBe('Not a whole number');
		expect(await type(editor, 0, 'big', '')).toBe('A value is necessary');
		expect(await type(editor, 0, 'active', 'No')).toBe(false);
		expect(await type(editor, 0, 'active', 'maybe')).toBe('Not true or false');
		expect(await type(editor, 0, 'at', '3/15/2024')).toEqual(new Date(2024, 2, 15, 13, 30));
		expect(await type(editor, 0, 'at', '2024-03-16 08:00')).toEqual(new Date(2024, 2, 16, 8));
		expect(await type(editor, 0, 'at', '2024-03-17T08:00:00Z')).toEqual(
			new Date('2024-03-17T08:00:00Z')
		);
		expect(await type(editor, 0, 'at', '2024-02-30')).toBe('Not a date');
		expect(await type(editor, 0, 'day', '12/31/2024')).toBe('2024-12-31');
		expect(await type(editor, 0, 'day', '2023-12-31')).toBe('The smallest value is 2024-01-01');
		expect(await type(editor, 0, 'status', 'paid out')).toBe('paid');
		expect(await type(editor, 0, 'status', 'closed')).toBe('Not one of the options');
		expect(await type(editor, 0, 'name', ' ')).toBe('No name');
	});

	it('uses the separators of the locale', async () => {
		const { editor } = setup({ locale: 'es-AR' });
		expect(await type(editor, 0, 'total', '1.234,5')).toBe(1234.5);
		expect(await type(editor, 0, 'total', '1.234')).toBe(1234);
		expect(await type(editor, 0, 'total', '1.5')).toBe('Not a number');
		expect(await type(editor, 0, 'total', '12,5')).toBe(12.5);
		expect(editor.begin(0, 'total')!.text).toBe('12,5');
		expect(await type(editor, 0, 'at', '15/3/2024')).toEqual(new Date(2024, 2, 15, 13, 30));
		const indian = setup({ locale: 'en-IN' });
		expect(await type(indian.editor, 0, 'total', '1,23,456')).toBeTypeOf('number');
		const arabic = setup({ locale: 'ar-EG' });
		expect(await type(arabic.editor, 0, 'total', '١٢٣')).toBe(123);
	});

	it('gives one edit for each row and nothing without a change', async () => {
		const { editor, calls } = setup();
		const draft = editor.begin(0, 'name')!;
		expect([draft.kind, draft.text, draft.value]).toEqual(['text', 'Ana', 'Ana']);
		expect((await draft.commit()).ok).toBe(true);
		expect(calls).toHaveLength(0);
		expect(editor.draft).toBeUndefined();
		await type(editor, 0, 'name', 'Eva');
		expect(calls).toEqual([[{ row: make()[0], key: 1, changes: { name: 'Eva' } }]]);
		expect(editor.begin(1, 'note')).toBeUndefined();
		const first = editor.begin(0, 'name')!;
		editor.begin(0, 'total');
		expect((await first.commit()).ok).toBe(false);
		expect(editor.draft?.field).toBe('total');
		editor.draft!.cancel();
		expect(editor.draft).toBeUndefined();
	});

	it('keeps the draft open for a value that is not valid', async () => {
		const { editor, calls } = setup();
		const draft = editor.begin(0, 'total')!;
		draft.input('x');
		expect((await draft.commit()).ok).toBe(false);
		expect([draft.error, editor.draft === draft]).toEqual(['Not a number', true]);
		draft.input('5');
		expect(draft.error).toBeUndefined();
		draft.set(7);
		expect([draft.text, draft.value]).toEqual(['7', 7]);
		await draft.commit();
		expect(calls[0][0].changes).toEqual({ total: 7 });
	});

	it('accepts a Standard Schema and a check with a promise', async () => {
		const upper: StandardSchema<string, string> = {
			'~standard': {
				version: 1,
				vendor: 'test',
				validate: (v) =>
					typeof v === 'string' && v.length > 1
						? { value: v.toUpperCase() }
						: { issues: [{ message: 'Too short' }] }
			}
		};
		const rows = [{ id: 1, code: 'ab', qty: 1 }];
		const onEdit = vi.fn();
		const editor = createEditor(rows, {
			columns: {
				code: { validate: upper },
				qty: { validate: (qty) => Promise.resolve(qty < 10 ? undefined : 'Too many') }
			},
			onEdit
		});
		const code = editor.begin(0, 'code')!;
		code.input('x');
		expect(await code.commit()).toEqual({ ok: false, error: 'Too short' });
		code.input('cd');
		await code.commit();
		expect(onEdit.mock.lastCall?.[0][0].changes).toEqual({ code: 'CD' });

		const qty = editor.begin(0, 'qty')!;
		qty.input('20');
		const commit = qty.commit();
		expect(qty.validating).toBe(true);
		expect(await commit).toEqual({ ok: false, error: 'Too many' });
		// A new input while the check runs: the old answer has no effect.
		qty.input('2');
		const old = qty.commit();
		qty.input('3');
		expect(await old).toEqual({ ok: false, error: undefined });
		await qty.commit();
		expect(onEdit.mock.lastCall?.[0][0].changes).toEqual({ qty: 3 });
	});

	it('never lets an old answer replace a newer value', async () => {
		const rows = [{ id: 1, qty: 1 }];
		const answers: ReturnType<typeof deferred>[] = [];
		const latest: (() => boolean)[] = [];
		const onReject = vi.fn();
		const editor = createEditor(rows, {
			columns: { qty: true },
			onReject,
			onEdit(_, request) {
				latest.push(() => request.isLatest(1, 'qty'));
				answers.push(deferred());
				return answers[answers.length - 1].promise;
			}
		});
		const write = async (qty: number) => {
			const result = await editor.write([{ index: 0, field: 'qty', value: qty }]);
			return result.saved;
		};
		const send = (qty: number) => {
			void write(qty);
		};
		const tick = () => new Promise((r) => setTimeout(r));

		send(2);
		send(3);
		await tick();
		expect([editor.value(0, 'qty'), editor.isPending(1, 'qty')]).toEqual([3, true]);
		expect(latest.map((f) => f())).toEqual([false, true]);
		// The older answer comes first: the newer value stays.
		answers[0].resolve();
		await tick();
		expect([editor.value(0, 'qty'), editor.isPending(1, 'qty')]).toEqual([3, true]);
		answers[1].resolve();
		await tick();
		expect([editor.value(0, 'qty'), editor.isPending(1, 'qty')]).toEqual([1, false]);

		// The newer answer comes first: the older one has no more effect.
		send(4);
		send(5);
		await tick();
		answers[3].resolve();
		await tick();
		expect(editor.isPending(1, 'qty')).toBe(false);
		answers[2].reject(new Error('late'));
		await tick();
		expect([editor.value(0, 'qty'), editor.error(1, 'qty')]).toEqual([1, undefined]);

		// The newer save fails: the older one that waits shows again, and then nothing.
		send(6);
		send(7);
		await tick();
		answers[5].reject(new Error('no'));
		await tick();
		expect([editor.value(0, 'qty'), editor.isPending(1, 'qty')]).toEqual([6, true]);
		expect((editor.error(1, 'qty') as Error).message).toBe('no');
		answers[4].reject(new Error('no'));
		await tick();
		expect([editor.value(0, 'qty'), editor.isPending(1, 'qty')]).toEqual([1, false]);
		expect(onReject).toHaveBeenCalledTimes(3);
	});

	it('goes back and forward through onEdit', async () => {
		const { editor, calls, items } = setup();
		await type(editor, 0, 'name', 'Eva');
		await editor.write([
			{ index: 0, field: 'total', value: 1 },
			{ index: 1, field: 'total', value: 2 }
		]);
		expect(calls[1].map((e) => e.changes)).toEqual([{ total: 1 }, { total: 2 }]);
		expect(editor.undo()?.edits.map((e) => e.changes)).toEqual([{ total: 10 }, { total: null }]);
		editor.undo();
		expect(items()).toEqual(make());
		expect([editor.canUndo, editor.undo()]).toEqual([false, undefined]);
		editor.redo();
		editor.redo();
		expect(items().map((r) => [r.name, r.total])).toEqual([
			['Eva', 1],
			['Bo', 2]
		]);
		expect(editor.canRedo).toBe(false);
	});

	it('takes a failed change out of the history', async () => {
		let fail = false;
		const sent: unknown[] = [];
		const editor = createEditor([{ id: 1, qty: 1 }], {
			columns: { qty: true },
			onEdit(edits) {
				sent.push(edits[0].changes.qty);
				return fail ? Promise.reject(new Error('no')) : Promise.resolve();
			}
		});
		const write = async (value: number) =>
			(await editor.write([{ index: 0, field: 'qty', value }])).saved;
		expect(await write(2)).toBe(true);
		fail = true;
		expect(await write(3)).toBe(false);
		fail = false;
		// Only the first change is in the history.
		expect(await editor.undo()!.saved).toBe(true);
		expect(editor.canUndo).toBe(false);
		fail = true;
		expect(await editor.redo()!.saved).toBe(false);
		expect([editor.canUndo, editor.canRedo]).toEqual([false, true]);
		fail = false;
		expect(await editor.redo()!.saved).toBe(true);
		fail = true;
		expect(await editor.undo()!.saved).toBe(false);
		expect([editor.canUndo, editor.canRedo]).toEqual([true, false]);
		expect(sent).toEqual([2, 3, 1, 2, 2, 1]);
	});

	it('does not go back to a value that failed', async () => {
		const answers: ReturnType<typeof deferred>[] = [];
		const sent: unknown[] = [];
		const editor = createEditor([{ id: 1, qty: 1 }], {
			columns: { qty: true },
			onEdit(edits) {
				sent.push(edits[0].changes.qty);
				answers.push(deferred());
				return answers[answers.length - 1].promise;
			}
		});
		await editor.write([{ index: 0, field: 'qty', value: 2 }]);
		await editor.write([{ index: 0, field: 'qty', value: 3 }]);
		answers[0].reject(new Error('no'));
		answers[1].resolve();
		await new Promise((r) => setTimeout(r));
		editor.undo();
		expect(sent).toEqual([2, 3, 1]);
	});

	it('writes a block of text, fills and clears only the cells that it can edit', async () => {
		const { editor, items } = setup();
		const view = {
			rows: [1, -1, 0],
			columns: ['id', 'total', 'name', { header: 'x', value: () => 1 }]
		} as const;
		const pasted = await editor.paste(
			view,
			[
				['5', 'Uno'],
				['bad', 'Dos']
			],
			{
				top: 0,
				left: 1,
				bottom: 0,
				right: 1
			}
		);
		// The second line of the block falls on the group row.
		expect(items().map((r) => r.total)).toEqual([10, 5]);
		expect(items()[1].name).toBe('Uno');
		expect(pasted.skipped).toEqual([]);

		const tiled = await editor.paste(view, [['7']], { top: 0, left: 0, bottom: 2, right: 1 });
		expect(items().map((r) => r.total)).toEqual([7, 7]);
		expect(tiled.skipped.map((s) => [s.index, s.field, s.reason])).toEqual([
			[1, 'id', 'readonly'],
			[0, 'id', 'readonly']
		]);

		await editor.write([{ index: 1, field: 'total', value: 3 }]);
		await editor.fill(view, { top: 0, left: 1, bottom: 2, right: 2 }, 'down');
		expect(items().map((r) => [r.total, r.name])).toEqual([
			[3, 'Uno'],
			[3, 'Uno']
		]);
		const right = await editor.fill(view, { top: 0, left: 1, bottom: 0, right: 2 }, 'right');
		expect(items()[1].name).toBe('3');
		expect(right.skipped).toEqual([]);

		const cleared = await editor.clear(view, { top: 0, left: 1, bottom: 2, right: 3 });
		expect(items().map((r) => r.total)).toEqual([null, null]);
		// The name has a check that refuses no text, and the last column has no field.
		expect(cleared.skipped.map((s) => `${s.field}:${s.reason}`).sort()).toEqual([
			':readonly',
			':readonly',
			'name:invalid',
			'name:invalid'
		]);
		expect(cleared.edits).toHaveLength(2);
	});

	it('does not show an editor without a type', () => {
		const warn = vi.fn();
		const rows = [{ id: 1, qty: null as number | null }];
		const editor = createEditor(rows, { columns: { qty: true }, onEdit: () => {}, warn });
		expect(editor.begin(0, 'qty')).toBeUndefined();
		expect(editor.canEdit(0, 'qty')).toBe(false);
		expect(warn).toHaveBeenCalledOnce();
		const typed = createEditor(rows, { columns: { qty: { type: 'number' } }, onEdit: () => {} });
		expect(typed.begin(0, 'qty')?.kind).toBe('number');
	});

	it('finds the row by its key after the list changes', async () => {
		const { editor, items, calls } = setup();
		const draft = editor.begin(0, 'name')!;
		draft.input('Eva');
		editor.setItems([...items()].reverse());
		await draft.commit();
		expect(calls[0][0].key).toBe(1);
		const gone = editor.begin(0, 'name')!;
		gone.input('x');
		editor.setItems([]);
		expect(await gone.commit()).toEqual({ ok: false, error: 'The row is not in the list' });
	});
});

describe('empty values', () => {
	it('keeps the type and the empty value of a column after all its values change', async () => {
		let rows = [
			{ id: 1, qty: null as number | null },
			{ id: 2, qty: 3 as number | null }
		];
		const editor = createEditor(rows, {
			columns: { qty: true },
			onEdit(edits) {
				rows = rows.map((row) => ({ ...row, ...edits.find((e) => e.key === row.id)?.changes }));
				editor.setItems(rows);
			}
		});
		const view = { columns: ['qty'] } as const;
		await editor.write([{ index: 0, field: 'qty', value: 5 }]);
		await editor.clear(view, { top: 0, left: 0, bottom: 1, right: 0 });
		expect(rows.map((r) => r.qty)).toEqual([null, null]);
		expect(editor.begin(0, 'qty')?.kind).toBe('number');
	});
});
