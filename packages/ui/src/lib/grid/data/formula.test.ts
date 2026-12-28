import { describe, expect, it } from 'vitest';
import { applyChanges } from './changes.js';
import {
	createFormulaSheet,
	formulaError,
	formulaFunction,
	isFormulaError,
	type FormulaValue
} from './formula.js';
import { random } from './random.test.fixtures.js';

const items = [
	{ id: 1, name: 'Ana', price: 2, qty: 3, day: new Date(2024, 2, 5) as Date | null },
	{ id: 2, name: 'bruno', price: 5, qty: 7, day: null },
	{ id: 3, name: 'Zoë', price: 1, qty: 1, day: null }
];
const make = () => createFormulaSheet(items, { columns: ['name', 'price', 'qty', 'day'] });

/** The text of a result, so that a test can show errors and dates. */
const show = (v: unknown) => (isFormulaError(v) ? v.code : v instanceof Date ? v.toISOString() : v);

/** The result of one formula in the cell `[name]` of row 3. */
function evaluate(formula: string) {
	const sheet = make();
	const done = sheet.setFormula(3, 'name', formula);
	if (!done.ok) return `error: ${done.message}`;
	return show(sheet.value(3, 'name'));
}

describe('formula syntax', () => {
	it.each([
		['=1+2*3', 7],
		['=(1+2)*3', 9],
		['=2^3^2', 64],
		['=-2^2', 4],
		['=50%*10', 5],
		['=10-2-3', 5],
		['=1+2&"x"', '3x'],
		['=1+1=2', true],
		['="a"<"B"', true],
		['="ABC"="abc"', true],
		['=1<>2', true],
		['=1/0', '#DIV/0!'],
		['="a"+1', '#VALUE!'],
		['="2"+1', 3],
		['=TRUE+1', 2],
		['=NOPE(1)', '#NAME?'],
		['=nothing', '#NAME?'],
		['=[price#99]', '#REF!'],
		['=Z9', '#REF!'],
		// The range holds the cell of the formula.
		['=SUM(A1:A3)', '#CIRC!'],
		['=SUM(A1:A2)', 0],
		['=sum(b1:b3)', 8],
		['=SUM($B$1:$C$3)', 19],
		['=B99', '#REF!'],
		['=SUM(B1:B99)', '#REF!'],
		['=#N/A', '#N/A'],
		['=10^400', '#NUM!'],
		['="a""b"', 'a"b'],
		['=[price#1]:[price#2]', '#VALUE!'],
		['=[price#*]', '#VALUE!']
	])('%s', (formula, result) => {
		expect(evaluate(formula)).toBe(result);
	});

	it.each(['=1+', '=(1', '=1)', '=SUM(1', '=[nope]', '=@', '=1:2', '=1 2', '=ABS(1,2)', '=IF(1)'])(
		'rejects %s and changes nothing',
		(formula) => {
			const sheet = make();
			const done = sheet.setFormula(1, 'name', formula);
			expect(done.ok).toBe(false);
			expect(sheet.value(1, 'name')).toBe('Ana');
			expect(sheet.formula(1, 'name')).toBeUndefined();
		}
	);

	it('limits the length, the nesting and the depth', () => {
		expect(evaluate(`=${'('.repeat(100)}1${')'.repeat(100)}`)).toBe(1);
		expect(evaluate(`=${'('.repeat(5000)}1${')'.repeat(5000)}`)).toMatch('error:');
		expect(evaluate(`=${'-'.repeat(5000)}1`)).toMatch('error:');
		expect(evaluate(`=${'ABS('.repeat(1000)}1${')'.repeat(1000)}`)).toMatch('error:');
		expect(evaluate(`=1${'+1'.repeat(1000)}`)).toBe(1001);
		expect(evaluate(`=1${'+1'.repeat(3000)}`)).toMatch('error:');
		expect(evaluate(`=1${'%'.repeat(2000)}`)).toMatch('error:');
		expect(evaluate(`="${'a'.repeat(9000)}"`)).toMatch('error:');
		expect(evaluate('=REPT("a",100000)')).toBe('#VALUE!');
		expect(evaluate('=REPT("a",20000)&REPT("a",20000)')).toBe('#VALUE!');
	});

	it('limits the cells of a range', () => {
		const sheet = createFormulaSheet(items, {
			columns: ['price', 'qty', 'name'],
			maxRangeCells: 4
		});
		sheet.setFormula(1, 'name', '=SUM(A1:B3)');
		expect(show(sheet.value(1, 'name'))).toBe('#VALUE!');
	});
});

describe('functions', () => {
	it.each([
		['=SUM(1,2,"3",TRUE)', 7],
		['=SUM([name#*], [price#*])', 8],
		['=AVERAGE([price#*])', 8 / 3],
		['=AVERAGE([day#2])', '#DIV/0!'],
		['=MIN([price#*])', 1],
		['=MAX([qty#*], 100)', 100],
		['=COUNT([name#*], 1, "2", "x")', 2],
		['=COUNTA([day#*])', 1],
		['=COUNTBLANK([day#*])', 2],
		['=PRODUCT([price#*])', 10],
		['=SUMPRODUCT([price#*],[qty#*])', 42],
		['=MEDIAN([price#*])', 2],
		['=MODE(1,2,2,3)', 2],
		['=ROUND(VAR([price#*]),4)', 4.3333],
		['=ROUND(VARP([price#*]),4)', 2.8889],
		['=ROUND(STDEV([price#*]),4)', 2.0817],
		['=ROUND(STDEVP([price#*]),4)', 1.6997],
		['=SMALL([price#*],2)', 2],
		['=LARGE([price#*],1)', 5],
		['=RANK([price#1],[price#*])', 2],
		['=RANK([price#1],[price#*],TRUE)', 2],
		['=SUMIF([name#*],"bruno",[price#*])', 5],
		['=SUMIF([price#*],">1")', 7],
		['=COUNTIF([name#*],"*o*")', 2],
		['=COUNTIF([name#*],"<>ana")', 2],
		['=COUNTIF([price#*],2)', 1],
		['=AVERAGEIF([price#*],">1",[qty#*])', 5],
		['=SUMIFS([qty#*],[price#*],">1",[name#*],"a*")', 3],
		['=COUNTIFS([price#*],">=1",[qty#*],"<5")', 2],
		['=ABS(-3)', 3],
		['=ROUND(1.005,2)', 1.01],
		['=ROUND(-2.5)', -3],
		['=ROUNDUP(1.21,1)', 1.3],
		['=ROUNDDOWN(-1.29,1)', -1.2],
		['=INT(-1.5)', -2],
		['=TRUNC(-1.5)', -1],
		['=CEILING(7,5)', 10],
		['=FLOOR(7,5)', 5],
		['=MOD(-7,3)', 2],
		['=POWER(2,10)', 1024],
		['=SQRT(-1)', '#NUM!'],
		['=LOG(8,2)', 3],
		['=SIGN(-4)', -1],
		['=IF([price#1]>1,"big","small")', 'big'],
		['=IF(FALSE,1/0,2)', 2],
		['=IF(1,,2)', 0],
		['=IFS(FALSE,1,TRUE,2)', 2],
		['=IFS(FALSE,1)', '#N/A'],
		['=IFERROR(1/0,"none")', 'none'],
		['=IFNA(1/0,"none")', '#DIV/0!'],
		['=SWITCH(2,1,"a",2,"b","c")', 'b'],
		['=SWITCH(9,1,"a","c")', 'c'],
		['=CHOOSE(2,"a","b")', 'b'],
		['=AND(TRUE,1,[price#*])', true],
		['=OR(FALSE,0)', false],
		['=XOR(TRUE,TRUE,TRUE)', true],
		['=NOT(0)', true],
		['=ISBLANK([day#2])', true],
		['=ISNUMBER([price#1])', true],
		['=ISTEXT([name#1])', true],
		['=ISERROR(1/0)', true],
		['=ISNA(NA())', true],
		['=CONCAT([name#*])', 'AnabrunoZoë'],
		['=CONCATENATE("a",1,TRUE)', 'a1TRUE'],
		['=TEXTJOIN("-",TRUE,"a","",[day#2],"b")', 'a-b'],
		['=LEFT("hello",2)&RIGHT("hello",2)&MID("hello",2,3)', 'heloell'],
		['=LEN("abc")', 3],
		['=UPPER("a")&LOWER("B")&PROPER("o\'neil zoë")', "AbO'Neil Zoë"],
		['=TRIM("  a   b ")', 'a b'],
		['=SUBSTITUTE("aaa","a","b",2)', 'aba'],
		['=SUBSTITUTE("aaa","a","b")', 'bbb'],
		['=REPLACE("abcdef",2,3,"X")', 'aXef'],
		['=FIND("b","abc")+SEARCH("B","abc")', 4],
		['=VALUE("12.5%")', 0.125],
		['=EXACT("a","A")', false],
		['=YEAR([day#1])*10000+MONTH([day#1])*100+DAY([day#1])', 20240305],
		['=YEAR("2023-07-01")', 2023],
		['=DATE(2024,3,6)-[day#1]', 1],
		['=DAYS("2024-03-10",[day#1])', 5],
		['=MONTH([day#1]+40)', 4],
		['=DAY(EOMONTH("2024-01-15",1))', 29],
		['=DAY(EDATE("2024-01-31",1))', 29],
		['=WEEKDAY([day#1])', 3],
		['=VLOOKUP("BRUNO",[name#1]:[qty#3],3,FALSE)', 7],
		['=VLOOKUP("x",[name#*]:[qty#*],2,FALSE)', '#N/A'],
		['=VLOOKUP(2,A1:C3,2)', '#N/A'],
		['=HLOOKUP([price#1],[price#1]:[qty#2],2,FALSE)', 5],
		['=MATCH(5,[price#*],0)', 2],
		['=INDEX([name#*]:[qty#*],2,3)', 7],
		['=XLOOKUP("zoë",[name#1]:[name#2],[qty#1]:[qty#2],"no")', 'no'],
		['=XLOOKUP(4,[price#*],[name#*],,1)', 'bruno'],
		['=XLOOKUP(4,[price#*],[name#*],,-1)', 'Ana']
	])('%s', (formula, result) => {
		const sheet = createFormulaSheet(items, { columns: ['name', 'price', 'qty', 'day', 'id'] });
		sheet.setFormula(1, 'id', formula);
		const found = show(sheet.value(1, 'id'));
		if (typeof result === 'number') expect(found).toBeCloseTo(result, 9);
		else expect(found).toBe(result);
	});

	it('takes the functions of the application', () => {
		const sheet = createFormulaSheet(items, {
			functions: {
				vat: formulaFunction(['number', 'number?'], (x, rate = 0.21) => x * (1 + rate)),
				join: formulaFunction(['list', 'text'], (list, between) => list.join(between)),
				fail: formulaFunction([], () => {
					throw new Error('no');
				})
			},
			formulas: { total: 'VAT([price])', all: 'JOIN([name#*],"/")', bad: 'FAIL()' }
		});
		expect(sheet.value(1, 'total')).toBeCloseTo(2.42);
		expect(sheet.value(1, 'all')).toBe('Ana/bruno/Zoë');
		expect(show(sheet.value(1, 'bad'))).toBe('#VALUE!');
	});

	it('keeps TODAY until the next recalculation', () => {
		let now = new Date(2024, 0, 1, 10);
		const sheet = createFormulaSheet(items, { formulas: { d: 'DAY(TODAY())' }, now: () => now });
		now = new Date(2024, 0, 2);
		expect(sheet.value(1, 'd')).toBe(1);
		sheet.recalculate();
		expect(sheet.value(1, 'd')).toBe(2);
	});
});

describe('the sheet', () => {
	it('has column formulas and formulas of cells', () => {
		const sheet = createFormulaSheet(items, {
			formulas: { total: '[price]*[qty]', share: '[total]/SUM([total#*])' }
		});
		expect(sheet.columns).toEqual(['id', 'name', 'price', 'qty', 'day', 'total', 'share']);
		expect(sheet.value(1, 'total')).toBe(6);
		expect(sheet.value(2, 'share')).toBeCloseTo(35 / 42);
		expect(sheet.value(9, 'total')).toBeUndefined();
		expect(sheet.valueAt(2, 'total')).toBe(1);
		expect(sheet.formula(1, 'total')).toBe('=[price]*[qty]');
		expect(sheet.formula(1, 'price')).toBeUndefined();
		expect(sheet.setFormula(1, 'total', '=100')).toEqual({ ok: true, recalculated: 4 });
		expect(sheet.value(1, 'total')).toBe(100);
		expect(sheet.value(2, 'share')).toBeCloseTo(35 / 136);
		sheet.setFormula(1, 'total', null);
		expect(sheet.value(1, 'total')).toBe(6);
		expect(sheet.setColumnFormula('share', null)).toEqual({ ok: true, recalculated: 0 });
		expect(sheet.value(1, 'share')).toBeUndefined();
	});

	it('reads B2 references by the order of a view', () => {
		const sheet = createFormulaSheet(items, { columns: ['name', 'price', 'qty'] });
		const view = [3, 2, 1];
		sheet.setFormula(1, 'name', '=B1+C2', view);
		expect(sheet.formula(1, 'name')).toBe('=[price#3]+[qty#2]');
		expect(sheet.value(1, 'name')).toBe(8);
		expect(sheet.a1(1, 'name', view)).toBe('=B1+C2');
		expect(sheet.a1(1, 'name')).toBe('=B3+C2');
		sheet.setFormula(2, 'name', '=B2*C2');
		expect(sheet.formula(2, 'name')).toBe('=[price]*[qty]');
		expect(sheet.value(2, 'name')).toBe(35);
	});

	it('finds cycles, and leaves them when a formula changes', () => {
		const sheet = make();
		sheet.setFormula(1, 'price', '=[qty]');
		sheet.setFormula(2, 'price', '=[price#1]+1');
		sheet.setFormula(1, 'qty', '=[price#2]');
		for (const [key, field] of [
			[1, 'price'],
			[1, 'qty'],
			[2, 'price']
		] as const)
			expect(show(sheet.value(key, field))).toBe('#CIRC!');
		sheet.setFormula(3, 'price', '=[qty#1]');
		expect(show(sheet.value(3, 'price'))).toBe('#CIRC!');
		sheet.setFormula(1, 'qty', '=10');
		expect(sheet.value(1, 'price')).toBe(10);
		expect(sheet.value(2, 'price')).toBe(11);
		expect(sheet.value(3, 'price')).toBe(10);
		sheet.setFormula(1, 'price', '=SUM([price#*])');
		expect(show(sheet.value(1, 'price'))).toBe('#CIRC!');
	});

	it('does a long chain without a deep stack', () => {
		const rows = Array.from({ length: 20000 }, (_, id) => ({ id, n: 1, sum: 0 }));
		const sheet = createFormulaSheet(rows);
		const list = rows.map((row) => ({
			key: row.id,
			field: 'sum' as const,
			formula: row.id ? `[sum#${row.id - 1}]+[n]` : '[n]'
		}));
		// From the end, so that each formula reads a cell that has no formula yet.
		sheet.setFormulas(list.reverse());
		expect(sheet.value(19999, 'sum')).toBe(20000);
		expect(sheet.setFormula(0, 'n', '=2')).toEqual({ ok: true, recalculated: 20001 });
		expect(sheet.value(19999, 'sum')).toBe(20001);
	});

	it('calculates only the cells that depend on a change', () => {
		const rows = Array.from({ length: 1000 }, (_, id) => ({ id, a: id, b: 1 }));
		const sheet = createFormulaSheet(rows, { formulas: { c: '[a]+[b]', d: '[c]*2' } });
		const change = applyChanges(rows, { update: [{ id: 5, a: 100, b: 1 }] });
		expect(sheet.apply(change)).toBe(2);
		expect(sheet.value(5, 'd')).toBe(202);
		expect(sheet.apply(applyChanges(change.items, { update: [change.items[7]] }))).toBe(0);
		expect(sheet.setFormula(3, 'b', '=1')).toEqual({ ok: true, recalculated: 3 });
	});

	it('keeps references through a removal, an insert and a move', () => {
		const rows = [1, 2, 3, 4, 5].map((id) => ({ id, n: id, out: 0 }));
		const sheet = createFormulaSheet(rows);
		sheet.setFormula(1, 'out', '=SUM([n#2]:[n#4])');
		sheet.setFormula(5, 'out', '=[n#3]*10');
		expect(sheet.value(1, 'out')).toBe(9);
		let change = applyChanges(rows, { add: [{ id: 6, n: 100, out: 0 }] }, { at: 2 });
		sheet.apply(change);
		expect(sheet.value(1, 'out')).toBe(109);
		change = applyChanges(change.items, { remove: [2, 3] });
		sheet.apply(change);
		// The ends move into the range, and a reference to a removed row is lost.
		expect(sheet.formula(1, 'out')).toBe('=SUM([n#6]:[n#4])');
		expect(sheet.value(1, 'out')).toBe(104);
		expect(show(sheet.value(5, 'out'))).toBe('#REF!');
		change = applyChanges(change.items, { add: [{ id: 3, n: 7, out: 0 }] }, { at: 0 });
		sheet.apply(change);
		expect(sheet.value(5, 'out')).toBe(70);
		// The formula of a removed row comes back with its key.
		const row = change.items.find((r) => r.id === 5)!;
		change = applyChanges(change.items, { remove: [5] });
		sheet.apply(change);
		expect(sheet.value(5, 'out')).toBeUndefined();
		change = applyChanges(change.items, { add: [row] });
		sheet.apply(change);
		expect(sheet.value(5, 'out')).toBe(70);
	});

	it('gives accessors for the other modules', () => {
		const sheet = createFormulaSheet(items, { formulas: { total: '[price]*[qty]' } });
		expect(items.map(sheet.accessor('total'))).toEqual([6, 35, 1]);
		expect(items.map(sheet.accessor('name'))).toEqual(['Ana', 'bruno', 'Zoë']);
		expect(items.map(sheet.numberAccessor('total'))).toEqual([6, 35, 1]);
		expect(items.map(sheet.numberAccessor('name'))).toEqual([null, null, null]);
	});

	it('takes a key of the application', () => {
		const rows = [
			{ code: 'a b', n: 2 },
			{ code: '12', n: 3 }
		];
		const sheet = createFormulaSheet(rows, { getKey: (row) => row.code, formulas: { d: '[n]*2' } });
		sheet.setFormula('a b', 'd', '=[n#"12"]+[n#"a b"]');
		expect(sheet.formula('a b', 'd')).toBe('=[n#"12"]+[n#"a b"]');
		expect(sheet.value('a b', 'd')).toBe(5);
	});

	it('gives the formulas of an export the lines and letters of the file', () => {
		const sheet = createFormulaSheet(items, {
			formulas: { total: '[price]*[qty]', share: '[total]/SUM([total#*])' },
			functions: { twice: formulaFunction(['number'], (x) => x * 2) }
		});
		sheet.setFormula(1, 'name', '=CONCAT([name#2]:[name#3])&TWICE(1)');
		sheet.setFormula(2, 'name', '=IFS(TRUE,[price#1])');
		sheet.setFormula(3, 'name', '=VLOOKUP([price#1],[price#*],1,FALSE)');
		const fields = ['name', 'qty', 'price', 'total', 'share'] as const;
		const read = (indexes?: Uint32Array) => {
			const columns = sheet.xlsxColumns(fields, { indexes });
			const rows = indexes ? [...indexes].map((i) => items[i]) : items;
			return rows.map((row) =>
				columns.map((column) =>
					typeof column === 'object' && 'value' in column && column.value
						? column.value(row)
						: undefined
				)
			);
		};
		const plain = read();
		// A function of the application is not in a spreadsheet.
		expect(plain[0][0]).toBe('222');
		expect(plain[1][0]).toEqual({ formula: '_xlfn.IFS(TRUE,C2)', value: 2 });
		expect(plain[2][0]).toEqual({ formula: 'VLOOKUP(C2,C2:C4,1,FALSE)', value: 2 });
		expect(plain[1][3]).toEqual({ formula: 'C3*B3', value: 35 });
		expect(plain[1][4]).toEqual({ formula: 'D3/SUM(D2:D4)', value: 35 / 42 });
		// A sorted export: a sum takes the cells in any order, and a lookup keeps its value.
		const sorted = read(Uint32Array.of(2, 0, 1));
		expect(sorted[0][4]).toEqual({ formula: 'D2/SUM(D2:D4)', value: 1 / 42 });
		expect(sorted[0][0]).toBe(2);
		// A row that is not in the file.
		const filtered = read(Uint32Array.of(0, 1));
		expect(filtered[0][3]).toEqual({ formula: 'C2*B2', value: 6 });
		expect(filtered[0][4]).toBe(6 / 42);
	});

	it('gives a date to an export with its format', () => {
		const sheet = createFormulaSheet(items, {
			formulas: { due: 'IF(ISBLANK([day]),"",[day]+30)' },
			timeZone: 'utc'
		});
		sheet.setColumnFormula('due', '=DATE(2024,1,2)');
		const [column] = sheet.xlsxColumns(['due']);
		expect(column).toMatchObject({ header: 'due', format: 'date' });
		if (typeof column !== 'object' || !('value' in column) || !column.value) throw new Error();
		expect(column.value(items[0])).toEqual({ formula: 'DATE(2024,1,2)', value: 45293 });
	});
});

// A random expression with its own value, to compare with the sheet.
type Expr =
	| { t: 'n'; v: number }
	| { t: 'ref'; row: number; col: number }
	| { t: 'range'; fn: 'SUM' | 'MIN' | 'MAX' | 'COUNT' | 'AVERAGE'; a: number[]; b: number[] }
	| { t: 'op'; op: '+' | '-' | '*' | '/'; a: Expr; b: Expr }
	| { t: 'if'; a: Expr; b: Expr; then: Expr; other: Expr };

const FIELDS = ['a', 'b', 'c'] as const;
type Field = (typeof FIELDS)[number];
type Cell = { id: number; a: number; b: number; c: number };

function expression(r: ReturnType<typeof random>, ids: readonly number[], depth: number): Expr {
	const kind = depth > 2 ? r.int(2) : r.int(5);
	const end = () => [r.pick(ids), r.int(3)];
	if (kind === 0) return { t: 'n', v: r.int(10) - 3 };
	if (kind === 1) return { t: 'ref', row: r.pick(ids), col: r.int(3) };
	if (kind === 2)
		return {
			t: 'range',
			fn: r.pick(['SUM', 'MIN', 'MAX', 'COUNT', 'AVERAGE'] as const),
			a: end(),
			b: end()
		};
	const sub = () => expression(r, ids, depth + 1);
	if (kind === 3) return { t: 'op', op: r.pick(['+', '-', '*', '/'] as const), a: sub(), b: sub() };
	return { t: 'if', a: sub(), b: sub(), then: sub(), other: sub() };
}

function text(e: Expr): string {
	if (e.t === 'n') return e.v < 0 ? `(${e.v})` : String(e.v);
	if (e.t === 'ref') return `[${FIELDS[e.col]}#${e.row}]`;
	if (e.t === 'range')
		return `${e.fn}([${FIELDS[e.a[1]]}#${e.a[0]}]:[${FIELDS[e.b[1]]}#${e.b[0]}])`;
	if (e.t === 'op') return `(${text(e.a)}${e.op}${text(e.b)})`;
	return `IF(${text(e.a)}>${text(e.b)},${text(e.then)},${text(e.other)})`;
}

/** The values of all cells with a search from each cell, without the sheet. */
function naive(rows: readonly Cell[], formulas: Map<string, Expr>) {
	const at = new Map(rows.map((row, i) => [row.id, i]));
	const inRange = (a: number[], b: number[]): [number, number][] | null => {
		const [p, q] = [at.get(a[0]), at.get(b[0])];
		if (p === undefined || q === undefined) return null;
		const out: [number, number][] = [];
		for (let i = Math.min(p, q); i <= Math.max(p, q); i++)
			for (let c = Math.min(a[1], b[1]); c <= Math.max(a[1], b[1]); c++) out.push([rows[i].id, c]);
		return out;
	};
	const readers = (e: Expr): [number, number][] => {
		if (e.t === 'ref') return at.has(e.row) ? [[e.row, e.col]] : [];
		if (e.t === 'range') return inRange(e.a, e.b) ?? [];
		if (e.t === 'op') return [...readers(e.a), ...readers(e.b)];
		return e.t === 'if' ? [e.a, e.b, e.then, e.other].flatMap(readers) : [];
	};
	const loops = (start: string) => {
		const seen = new Set<string>();
		const todo = [start];
		while (todo.length) {
			const found = formulas.get(todo.pop()!);
			for (const [row, col] of found ? readers(found) : []) {
				const key = `${row}:${col}`;
				if (key === start) return true;
				if (!seen.has(key)) {
					seen.add(key);
					todo.push(key);
				}
			}
		}
		return false;
	};
	const known = new Map<string, FormulaValue>();
	const cell = (row: number, col: number): FormulaValue => {
		const key = `${row}:${col}`;
		const formula = formulas.get(key);
		if (!formula) return rows[at.get(row)!][FIELDS[col]];
		let found = known.get(key);
		if (found === undefined) {
			found = loops(key) ? formulaError('#CIRC!') : run(formula);
			known.set(key, found);
		}
		return found;
	};
	const number = (v: FormulaValue) => (typeof v === 'boolean' ? Number(v) : (v as number));
	const run = (e: Expr): FormulaValue => {
		if (e.t === 'n') return e.v;
		if (e.t === 'ref') return at.has(e.row) ? cell(e.row, e.col) : formulaError('#REF!');
		if (e.t === 'range') {
			const list = inRange(e.a, e.b);
			if (!list) return e.fn === 'COUNT' ? 0 : formulaError('#REF!');
			const values: number[] = [];
			for (const [row, col] of list) {
				const v = cell(row, col);
				// A count skips the errors, as in a spreadsheet.
				if (isFormulaError(v) && e.fn !== 'COUNT') return v;
				if (typeof v === 'number') values.push(v);
			}
			const sum = values.reduce((x, y) => x + y, 0);
			if (e.fn === 'SUM') return sum;
			if (e.fn === 'COUNT') return values.length;
			if (e.fn === 'AVERAGE') return values.length ? sum / values.length : formulaError('#DIV/0!');
			return values.length ? Math[e.fn === 'MIN' ? 'min' : 'max'](...values) : 0;
		}
		const a = run(e.a);
		if (isFormulaError(a)) return a;
		const b = run(e.b);
		if (isFormulaError(b)) return b;
		if (e.t === 'if') return run(number(a) > number(b) ? e.then : e.other);
		const [x, y] = [number(a), number(b)];
		if (e.op === '/' && y === 0) return formulaError('#DIV/0!');
		const out = e.op === '+' ? x + y : e.op === '-' ? x - y : e.op === '*' ? x * y : x / y;
		return Number.isFinite(out) ? out : formulaError('#NUM!');
	};
	return (row: number, col: number) => cell(row, col);
}

const close = (a: unknown, b: unknown) =>
	typeof a === 'number' && typeof b === 'number'
		? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))
		: show(a) === show(b);

describe('random sheets', () => {
	it('agrees with a naive evaluation after each change', () => {
		for (let seed = 1; seed <= 60; seed++) {
			const r = random(seed);
			let next = 0;
			const row = (): Cell => ({ id: next++, a: r.int(9) - 3, b: r.int(9), c: r.int(5) });
			let rows: readonly Cell[] = Array.from({ length: 2 + r.int(8) }, row);
			const sheet = createFormulaSheet(rows);
			const formulas = new Map<string, Expr>();
			for (let step = 0; step < 40; step++) {
				const ids = rows.map((x) => x.id);
				const action = r.int(10);
				if (action < 6) {
					const key = r.pick(ids);
					const col = r.int(3);
					const formula = r.chance(0.2) ? null : expression(r, ids, 0);
					const done = sheet.setFormula(key, FIELDS[col], formula && text(formula));
					expect(done.ok).toBe(true);
					if (formula) formulas.set(`${key}:${col}`, formula);
					else formulas.delete(`${key}:${col}`);
				} else {
					const change = applyChanges(
						rows,
						action === 6
							? { add: [row()] }
							: action === 7 && ids.length > 1
								? { remove: [r.pick(ids)] }
								: { update: [{ ...r.pick(rows), [r.pick(FIELDS)]: r.int(20) }] },
						{ at: r.int(rows.length + 1) }
					);
					sheet.apply(change);
					rows = change.items;
					// A removal moves the ends of ranges. Read the new formulas from the sheet.
					if (change.removed.length) {
						for (const [key, formula] of formulas) {
							const [id, col] = key.split(':').map(Number);
							if (!rows.some((x) => x.id === id)) formulas.delete(key);
							else formulas.set(key, shrunk(formula, sheet.formula(id, FIELDS[col])!, id));
						}
					}
				}
				const expected = naive(rows, formulas);
				const state = () =>
					JSON.stringify({
						rows: rows.map((x) => x.id),
						formulas: [...formulas].map(([k, f]) => [k, text(f)]),
						action
					});
				for (const { id } of rows) {
					for (let col = 0; col < 3; col++) {
						const found = sheet.value(id, FIELDS[col]);
						const wanted = expected(id, col);
						if (!close(found, wanted))
							throw new Error(
								`seed ${seed} step ${step} cell ${id}:${FIELDS[col]} is ${show(found)}, not ${show(wanted)}: ${sheet.formula(id, FIELDS[col])} ${state()}`
							);
					}
				}
			}
		}
	});

	it('gives the same values by changes and by a new sheet', () => {
		const COLUMN_FORMULAS = [
			'[a]+[b]',
			'[c]*2',
			'[a]/SUM([a#*])',
			'SUM([a]:[c])',
			'[x]+[y]',
			'SUMIF([b#*],[b],[a#*])',
			'IF([a]>0,[a],[x])',
			'[y#0]+[c]',
			'SUM([a#0]:[a])',
			'MAX([x#*])+1',
			'RANK([a],[a#*])',
			'VLOOKUP([b],[b#*]:[c#*],2,FALSE)'
		];
		const fields = ['a', 'b', 'c', 'x', 'y'] as const;
		for (let seed = 1; seed <= 120; seed++) {
			const r = random(seed * 7);
			let next = 0;
			const row = (id = next++) => ({ id, a: r.int(9) - 3, b: r.int(4), c: r.int(5) });
			let rows = Array.from({ length: 1 + r.int(12) }, () => row()) as readonly {
				id: number;
				a: number;
				b: number;
				c: number;
			}[];
			const gone: (typeof rows)[number][] = [];
			const sheet = createFormulaSheet(rows, {
				columns: ['a', 'b', 'c', 'x', 'y'],
				formulas: { x: '[a]*[b]', y: '[x]+1' }
			});
			const reference = () => {
				const key = r.pick(rows).id;
				const field = r.pick(fields);
				if (r.chance(0.5)) return `[${field}#${key}]`;
				if (r.chance(0.3)) return `SUM([${field}#*])`;
				if (r.chance(0.3)) return `[${field}]`;
				return `SUM([${field}#${key}]:[${r.pick(fields)}#${r.pick(rows).id}])`;
			};
			for (let step = 0; step < 40; step++) {
				const action = r.int(12);
				let log = '';
				if (action < 4) {
					const key = r.pick(rows).id;
					const field = r.pick(fields);
					const formula = r.chance(0.25) ? null : `${reference()}+${reference()}`;
					log = `set ${key} ${field} ${formula}`;
					sheet.setFormula(key, field, formula);
				} else if (action === 4) {
					const field = r.pick(['x', 'y'] as const);
					const formula = r.chance(0.15) ? null : r.pick(COLUMN_FORMULAS);
					log = `column ${field} ${formula}`;
					sheet.setColumnFormula(field, formula);
				} else {
					let change;
					const at = r.int(rows.length + 1);
					if (action === 5) change = applyChanges(rows, { add: [row()] }, { at });
					else if (action === 6 && rows.length > 1) {
						const removed = r.pick(rows);
						gone.push(removed);
						change = applyChanges(rows, { remove: [removed.id] });
					} else if (action === 7 && gone.length) {
						change = applyChanges(rows, { add: [gone.pop()!] }, { at });
					} else if (action === 8 && rows.length > 1) {
						// A move: the row goes out and comes in with one change.
						const from = r.int(rows.length);
						const items = rows.filter((_, i) => i !== from);
						const to = r.int(items.length + 1);
						items.splice(to, 0, rows[from]);
						change = { items, added: [to], removed: [from], updated: [] };
					} else {
						change = applyChanges(rows, {
							update: [{ ...r.pick(rows), [r.pick(['a', 'b', 'c'])]: r.int(9) - 3 }]
						});
					}
					log = `apply ${action} ${JSON.stringify(change.items.map((x) => x.id))}`;
					sheet.apply(change);
					rows = change.items;
				}
				const fresh = createFormulaSheet(rows, {
					columns: ['a', 'b', 'c', 'x', 'y'],
					formulas: { x: '0', y: '0' }
				});
				for (const field of ['x', 'y'] as const) {
					expect(fresh.setColumnFormula(field, sheet.columnFormula(field) ?? null).ok).toBe(true);
				}
				const cells = [];
				for (const { id } of rows) {
					for (const field of fields) {
						const formula = sheet.formula(id, field);
						if (formula && formula !== sheet.columnFormula(field))
							cells.push({ key: id, field, formula });
					}
				}
				expect(fresh.setFormulas(cells).ok).toBe(true);
				for (const { id } of rows) {
					for (const field of fields) {
						const found = sheet.value(id, field);
						const wanted = fresh.value(id, field);
						if (!close(found, wanted))
							throw new Error(
								`seed ${seed} step ${step} (${log}) cell ${id}:${field} is ${show(found)}, not ${show(wanted)}: ${sheet.formula(id, field)}`
							);
					}
				}
			}
		}
	});
});

/** The ends of the ranges as the sheet writes them after a removal. */
function shrunk(expr: Expr, written: string, own: number): Expr {
	const ends = [...written.matchAll(/\[([abc])(?:#(\d+))?\]:\[([abc])(?:#(\d+))?\]/g)];
	let i = 0;
	const visit = (e: Expr): Expr => {
		if (e.t === 'range') {
			const [, a, p, b, q] = ends[i++];
			return {
				...e,
				a: [p === undefined ? own : Number(p), FIELDS.indexOf(a as Field)],
				b: [q === undefined ? own : Number(q), FIELDS.indexOf(b as Field)]
			};
		}
		if (e.t === 'op') {
			const a = visit(e.a);
			return { ...e, a, b: visit(e.b) };
		}
		if (e.t === 'if') {
			const a = visit(e.a);
			const b = visit(e.b);
			const then = visit(e.then);
			return { ...e, a, b, then, other: visit(e.other) };
		}
		return e;
	};
	return visit(expr);
}
