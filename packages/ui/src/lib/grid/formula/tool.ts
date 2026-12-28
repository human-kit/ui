/** The tools of an agent for formulas: one reads them and one writes them. */
import type { ToolKit } from '../agent.js';
import { referenceSpans, type ReferenceText } from '../data/formula-parse.js';
import type { ColumnDef, PluginHost } from '../core.js';
import type { FormulaSheet } from '../data/formula.js';
import type { Key } from '../data/types.js';

type Target = {
	fieldOf(column: ColumnDef<unknown> | undefined): string | undefined;
	columnDef(column: string): ColumnDef<unknown> | undefined;
	editable(p: number, column: string): { index: number; field: string } | undefined;
	commitFormulas(
		list: { key: Key; field: string; formula: string | null }[],
		view?: readonly Key[]
	): { ok: boolean; message?: string } | undefined;
};

type Change = { key: Key; column: string; formula: string | null };

export function formulaTools(
	kit: ToolKit,
	host: PluginHost<unknown>,
	sheet: Pick<
		FormulaSheet<unknown, unknown, Key, string>,
		'formula' | 'columnFormula' | 'value' | 'check' | 'functions' | 'kind' | 'columns'
	>,
	grid: Target
): void {
	const max = kit.options.maxRows ?? 200;
	/** The columns of the agent that have a field of the sheet. */
	const fields = () =>
		(host.columns() as ColumnDef<unknown>[]).flatMap((c) => {
			const field = c.agent === false ? undefined : grid.fieldOf(c);
			return field === undefined ? [] : [{ column: c.id, field }];
		});
	const plain = (v: unknown) =>
		v instanceof Date ? v.toISOString() : typeof v === 'object' && v ? String(v) : v;
	/**
	 * `true` when the formula reads only columns of the agent. `[field]` names one, and `B2` one by its
	 * place in the sheet. A range also reads the columns between its ends.
	 */
	function readable(formula: string): boolean {
		const own = new Set(fields().map((f) => f.field));
		const at = (ref: ReferenceText) =>
			'field' in ref ? sheet.columns.indexOf(ref.field) : ref.column;
		return referenceSpans(formula).every(({ from, to = from }) => {
			const a = at(from),
				b = at(to);
			// A name that no column has does not give a value.
			if (a < 0 || b < 0) return true;
			for (let c = Math.min(a, b); c <= Math.max(a, b); c++)
				if (sheet.columns[c] !== undefined && !own.has(sheet.columns[c])) return false;
			return true;
		});
	}

	kit.add(
		'formulas',
		'Reads the formulas of the grid. A formula starts with "=". "[price]" is the field of the same ' +
			'row, "[price#3]" the field of the row with key 3, "[price#*]" the whole column, and ' +
			'"[price#1]:[price#5]" a range. Gives the formulas of columns, and of cells with their values.',
		{
			type: 'object',
			properties: {
				keys: {
					type: 'array',
					items: { type: ['string', 'number'] },
					description: 'The rows to read. Without it, the first rows of the view.'
				},
				functions: { type: 'boolean', description: 'Also gives the names of the functions.' },
				offset: { type: 'integer', minimum: 0, description: 'Of the cells.' }
			},
			required: [],
			additionalProperties: false
		},
		true,
		(input) => {
			const columns = fields();
			const length = kit.secret() ? host.grid.count : Math.min(max, host.grid.count);
			const keys =
				(input.keys as Key[] | undefined)?.slice(0, max) ??
				kit
					.order(
						Array.from({ length }, (_, p) => host.grid.keyAt(p)),
						(key) => key
					)
					.slice(0, max);
			const cells: unknown[] = [];
			const from = Math.max(0, (input.offset as number) | 0);
			for (const key of keys)
				for (const { column, field } of columns) {
					if (sheet.kind(key, field) !== 'cell') continue;
					const formula = sheet.formula(key, field)!;
					// A formula that reads another column does not show, and neither does its result.
					if (readable(formula))
						cells.push({ key, column, formula, value: plain(sheet.value(key, field)) });
				}
			return {
				columns: columns.map(({ column, field }) => {
					const formula = sheet.columnFormula(field) ?? null;
					return formula === null || readable(formula)
						? { column, field, formula }
						: { column, field, formula: null, hidden: true };
				}),
				cells: cells.slice(from, from + max),
				...(from + max < cells.length && { nextOffset: from + max }),
				rowsRead: keys.length,
				...(input.functions ? { functions: [...sheet.functions.keys()] } : {})
			};
		}
	);

	const access = kit.options.edit;
	if (!access) return;
	kit.add(
		'set_formulas',
		`${access.description} Puts formulas in cells, or removes them with null. The user must confirm.`,
		{
			type: 'object',
			additionalProperties: false,
			required: ['changes'],
			properties: {
				changes: {
					type: 'array',
					minItems: 1,
					items: {
						type: 'object',
						additionalProperties: false,
						required: ['key', 'column', 'formula'],
						properties: {
							key: { type: ['string', 'number'] },
							column: { type: 'string' },
							formula: { type: ['string', 'null'] }
						}
					}
				}
			}
		},
		false,
		async (input) => {
			const given = input.changes as Change[];
			if (!Array.isArray(given) || !given.length) kit.fail('changes must be a list');
			if (given.length > max) kit.fail('Too many changes in one call');
			// Each change is checked before the user sees the question.
			const list = given.map((change) => {
				const column = kit.column(change?.column).id;
				const name = `${column}, ${String(change.key)}`;
				const field = grid.fieldOf(grid.columnDef(column));
				if (field === undefined) return kit.fail(`${column}: this column takes no formula`);
				const p = host.grid.indexOfKey(change.key);
				if (p < 0) return kit.fail(`${name}: no row with this key`);
				if (!grid.editable(p, column)) return kit.fail(`${name}: this cell cannot be changed`);
				const { formula } = change;
				if (formula !== null) {
					if (typeof formula !== 'string' || !formula.startsWith('='))
						return kit.fail(`${name}: a formula starts with "="`);
					if (!readable(formula))
						return kit.fail(`${name}: the formula reads a column that you cannot use`);
					const bad = sheet.check(change.key, formula);
					if (bad) return kit.fail(`${name}: ${bad.message} at ${bad.position}`);
				}
				return { key: change.key, field, formula };
			});
			const asked = given.map(({ key, column, formula }) => ({ key, column, value: formula }));
			if ((await access.confirm(asked)) !== true) kit.fail('The user did not confirm');
			const result = grid.commitFormulas(list);
			if (result && !result.ok) kit.fail(result.message!);
			return {
				changed: list.length,
				values: list.map(({ key, field }) => ({ key, value: plain(sheet.value(key, field)) }))
			};
		},
		{ destructiveHint: true, consequentialHint: true }
	);
}
