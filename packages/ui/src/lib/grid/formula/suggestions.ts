/** The suggestions of the editor: the fields of the sheet and the functions. */
import type { ColumnDef, PluginHost } from '../core.js';
import type { FormulaSheet } from '../data/formula.js';
import type { Suggestion } from './field.js';
import type { GridFormulaMessages } from './messages.js';

/** The kinds of the arguments of the functions that do not tell them. */
const KINDS: Record<string, string> = {
	'SUM AVERAGE MIN MAX COUNT COUNTA PRODUCT MEDIAN MODE STDEV STDEVP VAR VARP SUMPRODUCT CONCAT CONCATENATE':
		'...list',
	'AND OR XOR': '...boolean',
	COUNTBLANK: 'list',
	RANK: 'number list number?',
	'SUMIF AVERAGEIF': 'list value list?',
	COUNTIF: 'list value',
	COUNTIFS: 'list value ...value',
	SUMIFS: 'list list value ...value',
	IF: 'boolean value value?',
	IFS: 'boolean value ...value',
	'IFERROR IFNA': 'value value',
	SWITCH: 'value value value ...value',
	CHOOSE: 'number ...value',
	TEXTJOIN: 'text boolean ...list',
	'LARGE SMALL': 'list number',
	'VLOOKUP HLOOKUP': 'value list number boolean?',
	MATCH: 'value list number?',
	INDEX: 'list number number?',
	XLOOKUP: 'value list list value? number?'
};
const known = new Map(
	Object.entries(KINDS).flatMap(([names, kinds]) =>
		names.split(' ').map((name) => [name, kinds.split(' ')] as const)
	)
);

/** The functions that people use the most come first. */
const FIRST = 'SUM AVERAGE COUNT MIN MAX IF ROUND CONCAT SUMIF COUNTIF XLOOKUP TODAY'.split(' ');
const rank = (name: string) => FIRST.indexOf(name) + 1 || FIRST.length + 1;
const byUse = (a: string, b: string) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);

export function suggestions(
	host: PluginHost<unknown>,
	sheet: Pick<FormulaSheet<unknown, unknown, string, string>, 'columns' | 'functions'>,
	words: GridFormulaMessages,
	has: (field: string) => boolean
): { fields: Suggestion[]; functions: Suggestion[] } {
	const titles = new Map<string, string>();
	for (const column of host.columns() as ColumnDef<unknown>[]) {
		const field = column.accessorKey ?? column.id;
		if (column.kind !== 'selection' && has(field))
			titles.set(field, column.textValue ?? column.header ?? field);
	}
	// The fields of the columns come first.
	for (const field of sheet.columns) if (!titles.has(field)) titles.set(field, words.field);
	const name = (kind: string) => {
		const more = kind.startsWith('...');
		const optional = kind.endsWith('?');
		const key = kind.replace(/^\.\.\.|\?$/g, '') as keyof GridFormulaMessages['kinds'];
		const word = words.kinds[key] ?? key;
		return more ? `${word}, …` : optional ? `[${word}]` : word;
	};
	return {
		fields: [...titles].map(([field, title]) => ({
			id: field,
			label: field,
			hint: title === field ? words.field : title
		})),
		functions: [...sheet.functions.keys()].sort(byUse).map((id) => {
			const kinds = sheet.functions.get(id)!.kinds ?? known.get(id);
			return { id, label: id, hint: kinds ? `(${kinds.map(name).join(', ')})` : '(…)' };
		})
	};
}
