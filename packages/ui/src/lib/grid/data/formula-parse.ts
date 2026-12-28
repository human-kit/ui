/**
 * The text of a formula: tokens, the syntax tree and the text of a tree. Nothing here runs the text as
 * code.
 */
import { formulaError, type FormulaErrorCode, type FormulaValue } from './formula-functions.js';
import type { Key } from './types.js';

export const MAX_FORMULA_LENGTH = 8192;
/** Parentheses, functions and signs inside each other. */
export const MAX_NESTING = 128;
/** The height of the syntax tree. A chain of operators adds one for each operator. */
export const MAX_DEPTH = 1024;

/**
 * The row of a reference: the row of the formula, the whole column, or the row with a key. A copy of a
 * formula moves a row with a key as many lines as the cell moves. A `fixed` row, `#$`, does not move.
 */
export type RowReference = 'this' | 'all' | { readonly key: Key; readonly fixed?: boolean };
export type ReferenceNode = { kind: 'ref'; column: number; row: RowReference; depth: number };
export type RangeNodeOfTree = {
	kind: 'range';
	from: ReferenceNode;
	to: ReferenceNode;
	depth: number;
};
export type BinaryOperator =
	'+' | '-' | '*' | '/' | '^' | '&' | '=' | '<>' | '<' | '<=' | '>' | '>=';
export type Node =
	| { kind: 'value'; value: FormulaValue; depth: number }
	| ReferenceNode
	| RangeNodeOfTree
	| { kind: 'group'; inner: Node; depth: number }
	| { kind: 'unary'; op: '-' | '+' | '%'; inner: Node; depth: number }
	| { kind: 'binary'; op: BinaryOperator; left: Node; right: Node; depth: number }
	| { kind: 'call'; name: string; args: Node[]; depth: number };

export class FormulaSyntaxError extends Error {
	constructor(
		message: string,
		/** The position in the text, from 0. */
		readonly position: number
	) {
		super(message);
	}
}

export type ParseContext = {
	/** The number of a field, or `undefined` when no column has this name. */
	column(name: string): number | undefined;
	/**
	 * A reference such as `B2`: both numbers from 0. `null` is a cell outside the data, and a formula
	 * without this function accepts only `[field]` references.
	 */
	cell?: (column: number, row: number, fixed: boolean) => ReferenceNode | null;
};

type Token = { type: string; text: string; at: number; match: RegExpExecArray };

const RULES: [type: string, pattern: RegExp][] = [
	['space', /\s+/y],
	['number', /(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/y],
	['text', /"((?:[^"]|"")*)"/y],
	['error', /#(DIV\/0!|REF!|NAME\?|VALUE!|CIRC!|NUM!|N\/A)/y],
	['field', /\[([^\]#]*)(?:#("(?:[^"]|"")*"|[^\]"]*))?\]/y],
	['word', /[$A-Za-z_\u00c0-\uffff][$\w.\u00c0-\uffff]*/y],
	['op', /<>|<=|>=|[-+*/^&=<>%(),;:]/y]
];

function tokens(source: string): Token[] {
	const out: Token[] = [];
	let at = 0;
	outer: while (at < source.length) {
		for (const [type, pattern] of RULES) {
			pattern.lastIndex = at;
			const match = pattern.exec(source);
			if (!match) continue;
			if (type !== 'space') out.push({ type, text: match[0], at, match });
			at += match[0].length;
			continue outer;
		}
		throw new FormulaSyntaxError(`Unexpected "${source[at]}"`, at);
	}
	return out;
}

const PRECEDENCE: Record<string, number> = {
	'=': 1,
	'<>': 1,
	'<': 1,
	'<=': 1,
	'>': 1,
	'>=': 1,
	'&': 2,
	'+': 3,
	'-': 3,
	'*': 4,
	'/': 4,
	'^': 5
};

export function lettersToColumn(letters: string): number {
	let n = 0;
	for (const c of letters.toUpperCase()) n = n * 26 + c.charCodeAt(0) - 64;
	return n - 1;
}

export function columnLetters(index: number): string {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
}

function rowKey(given: string): RowReference {
	if (given === '*') return 'all';
	if (given.length > 1 && given.startsWith('$')) {
		const row = rowKey(given.slice(1));
		return typeof row === 'object' ? { ...row, fixed: true } : row;
	}
	if (given.startsWith('"')) return { key: given.slice(1, -1).replace(/""/g, '"') };
	return { key: /^-?\d+(\.\d+)?$/.test(given) ? Number(given) : given };
}

/**
 * Makes the syntax tree of a formula, with or without its first `=`. The order of the operators is the
 * order of a spreadsheet: range, sign, percent, power, product, sum, `&` and comparison.
 */
export function parse(source: string, context: ParseContext): Node {
	if (source.length > MAX_FORMULA_LENGTH)
		throw new FormulaSyntaxError(
			`A formula has ${MAX_FORMULA_LENGTH} characters at most`,
			MAX_FORMULA_LENGTH
		);
	const offset = source.startsWith('=') ? 1 : 0;
	const list = tokens(source.slice(offset));
	let next = 0;
	let nesting = 0;

	const fail = (message: string, token = list[next]): never => {
		throw new FormulaSyntaxError(message, token ? token.at + offset : source.length);
	};
	const take = (text: string): boolean => {
		const token = list[next];
		if (token?.type !== 'op' || token.text !== text) return false;
		next++;
		return true;
	};
	const deeper = <N extends Node>(node: N): N => {
		if (node.depth > MAX_DEPTH) fail('The formula is too deep');
		return node;
	};
	const value = (v: FormulaValue): Node => ({ kind: 'value', value: v, depth: 1 });

	function expression(min: number): Node {
		let left = percent();
		for (;;) {
			const token = list[next];
			const precedence = token?.type === 'op' ? PRECEDENCE[token.text] : undefined;
			if (precedence === undefined || precedence < min) return left;
			next++;
			const right = expression(precedence + 1);
			left = deeper({
				kind: 'binary',
				op: token.text as BinaryOperator,
				left,
				right,
				depth: Math.max(left.depth, right.depth) + 1
			});
		}
	}

	function percent(): Node {
		let node = signed();
		while (take('%')) node = deeper({ kind: 'unary', op: '%', inner: node, depth: node.depth + 1 });
		return node;
	}

	function nested<T>(read: () => T): T {
		if (++nesting > MAX_NESTING) fail('The formula has too many levels');
		const out = read();
		nesting--;
		return out;
	}

	function signed(): Node {
		const token = list[next];
		if (take('-') || take('+')) {
			const inner = nested(signed);
			return { kind: 'unary', op: token.text as '-' | '+', inner, depth: inner.depth + 1 };
		}
		return range();
	}

	function range(): Node {
		const from = primary();
		if (!take(':')) return from;
		const token = list[next];
		const to = primary();
		if (from.kind === 'ref' && to.kind === 'ref') return { kind: 'range', from, to, depth: 2 };
		// A cell outside the data.
		const lost = (n: Node) => n.kind === 'value' && n.value === formulaError('#REF!');
		if ((from.kind === 'ref' || lost(from)) && (to.kind === 'ref' || lost(to)))
			return value(formulaError('#REF!'));
		return fail('A range has a reference on each side', token);
	}

	function primary(): Node {
		const token = list[next++];
		if (!token) return fail('The formula stops too soon');
		if (token.type === 'number') {
			const n = Number(token.text);
			return value(Number.isFinite(n) ? n : formulaError('#NUM!'));
		}
		if (token.type === 'text') return value(token.match[1].replace(/""/g, '"'));
		if (token.type === 'error') return value(formulaError(token.text as FormulaErrorCode));
		if (token.type === 'field') {
			const name = token.match[1].trim();
			const column = context.column(name);
			if (column === undefined) return fail(`Unknown field "${name}"`, token);
			const given = token.match[2];
			return {
				kind: 'ref',
				column,
				row: given === undefined ? 'this' : rowKey(given.trim()),
				depth: 1
			};
		}
		if (token.text === '(') {
			const inner = nested(() => expression(1));
			if (!take(')')) fail('A ")" is missing');
			return deeper({ kind: 'group', inner, depth: inner.depth + 1 });
		}
		if (token.type !== 'word') return fail(`Unexpected "${token.text}"`, token);
		if (take('(')) return call(token);
		const upper = token.text.toUpperCase();
		if (upper === 'TRUE' || upper === 'FALSE') return value(upper === 'TRUE');
		const cell = /^\$?([A-Za-z]{1,3})(\$?)(\d{1,9})$/.exec(token.text);
		if (!cell) return value(formulaError('#NAME?'));
		if (!context.cell) return fail('Use a [field] reference here', token);
		return (
			context.cell(lettersToColumn(cell[1]), Number(cell[3]) - 1, !!cell[2]) ??
			value(formulaError('#REF!'))
		);
	}

	function call(token: Token): Node {
		const args: Node[] = [];
		let depth = 0;
		if (!take(')')) {
			for (;;) {
				const following = list[next];
				// An empty argument, as in `IF(a,,b)`.
				const empty = following?.type === 'op' && /^[,;)]$/.test(following.text);
				const arg = empty ? value(null) : nested(() => expression(1));
				args.push(arg);
				depth = Math.max(depth, arg.depth);
				if (take(')')) break;
				if (!take(',') && !take(';')) fail('A "," or a ")" is missing');
			}
		}
		return deeper({ kind: 'call', name: token.text.toUpperCase(), args, depth: depth + 1 });
	}

	const tree = expression(1);
	if (next < list.length) fail(`Unexpected "${list[next].text}"`);
	return tree;
}

/** A text such as `[price#3]`. */
export function fieldText(field: string, row: RowReference): string {
	if (row === 'this') return `[${field}]`;
	if (row === 'all') return `[${field}#*]`;
	const { key } = row;
	const bare =
		typeof key === 'number' || (/^[^\s"\]*$][^\s\]"]*$/.test(key) && !/^-?\d+(\.\d+)?$/.test(key));
	return `[${field}#${row.fixed ? '$' : ''}${bare ? key : `"${key.replace(/"/g, '""')}"`}]`;
}

export type Writer = {
	/** `null` is a reference that this notation cannot write. `inside` is the function that gets it. */
	reference(node: ReferenceNode | RangeNodeOfTree, inside: string | undefined): string | null;
	/** `null` is a function that this notation does not have. */
	name(name: string): string | null;
};

/** The text of a tree, without `=`. `null` when the writer cannot write a part of it. */
export function print(node: Node, writer: Writer, inside?: string): string | null {
	switch (node.kind) {
		case 'value': {
			const v = node.value;
			if (v === null) return '';
			if (typeof v === 'string') return `"${v.replace(/"/g, '""')}"`;
			if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
			return String(v);
		}
		case 'ref':
		case 'range':
			return writer.reference(node, inside);
		case 'group': {
			const inner = print(node.inner, writer, inside);
			return inner === null ? null : `(${inner})`;
		}
		case 'unary': {
			const inner = print(node.inner, writer);
			if (inner === null) return null;
			return node.op === '%' ? `${inner}%` : `${node.op}${inner}`;
		}
		case 'binary': {
			const left = print(node.left, writer);
			const right = print(node.right, writer);
			return left === null || right === null ? null : `${left}${node.op}${right}`;
		}
		case 'call': {
			const name = writer.name(node.name);
			if (name === null) return null;
			const args: string[] = [];
			for (const arg of node.args) {
				const text = print(arg, writer, node.name);
				if (text === null) return null;
				args.push(text);
			}
			return `${name}(${args.join(',')})`;
		}
	}
}

/** A reference in the text of a formula: where it is, and the cells that it names. */
export type ReferenceSpan = {
	/** The positions in the text, `to` not included. */
	start: number;
	end: number;
	from: ReferenceText;
	/** The other end of a range. */
	to?: ReferenceText;
};
export type ReferenceText = (
	| { field: string; row: RowReference }
	/** A reference such as `B2`: both numbers from 0. */
	| { column: number; line: number; fixed: boolean }
) & { start: number; end: number };

/** The references of a text that the user still writes. A part that is not correct does not stop it. */
export function referenceSpans(source: string): ReferenceSpan[] {
	const found: (ReferenceText | ':' | undefined)[] = [];
	let at = 0;
	outer: while (at < source.length) {
		for (const [type, pattern] of RULES) {
			pattern.lastIndex = at;
			const match = pattern.exec(source);
			if (!match) continue;
			const start = at;
			at += match[0].length;
			if (type === 'space') continue outer;
			const place = { start, end: at };
			if (type === 'field') {
				const given = match[2];
				found.push({
					...place,
					field: match[1].trim(),
					row: given === undefined ? 'this' : rowKey(given.trim())
				});
			} else if (type === 'word') {
				const cell = /^\$?([A-Za-z]{1,3})(\$?)(\d{1,9})$/.exec(match[0]);
				found.push(
					cell && source[at] !== '('
						? {
								...place,
								column: lettersToColumn(cell[1]),
								line: Number(cell[3]) - 1,
								fixed: !!cell[2]
							}
						: undefined
				);
			} else found.push(match[0] === ':' ? ':' : undefined);
			continue outer;
		}
		// A character that no token has, such as the quote of a text that is not closed.
		if (source[at] === '"') break;
		at++;
		found.push(undefined);
	}
	const out: ReferenceSpan[] = [];
	for (let i = 0; i < found.length; i++) {
		const from = found[i];
		if (!from || from === ':') continue;
		const to = found[i + 1] === ':' ? found[i + 2] : undefined;
		if (to && to !== ':') {
			out.push({ start: from.start, end: to.end, from, to });
			i += 2;
		} else out.push({ start: from.start, end: from.end, from });
	}
	return out;
}
