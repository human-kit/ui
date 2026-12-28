/**
 * An expression over the other values of one row, such as `[price] * [units]`. It has the operators and the
 * functions of the formulas, and each `[name]` is a value of the same row. It has no ranges of cells.
 */
import {
	builtins,
	formulaError,
	FormulaError,
	single,
	Span,
	toNumber,
	type Argument,
	type Environment,
	type FormulaFunction,
	type FormulaValue
} from './formula-functions.js';
import { FormulaSyntaxError, parse, print, referenceSpans, type Node } from './formula-parse.js';
import { binaryValue, nameInFiles } from './formula.js';

export { FormulaError, FormulaSyntaxError, type FormulaValue };

export type Expression = {
	/** The names that the expression reads, each one time. */
	references: string[];
	/** The value of one row. `read` gives the value of a reference. */
	run(read: (name: string) => unknown): FormulaValue;
};

let table: Map<string, FormulaFunction> | undefined;
/** The functions that an expression can use. */
export const expressionFunctions = (): ReadonlyMap<string, FormulaFunction> =>
	(table ??= builtins());

/** The value of a row as a value of a formula. */
export function expressionValue(value: unknown): FormulaValue {
	if (value === null || value === undefined) return null;
	if (typeof value === 'bigint') return Number(value);
	if (
		typeof value === 'number' ||
		typeof value === 'string' ||
		typeof value === 'boolean' ||
		value instanceof Date ||
		value instanceof FormulaError
	)
		return value;
	return String(value);
}

/**
 * Makes the function of an expression. It throws `FormulaSyntaxError` for a text that is not correct, for a
 * reference that `known` does not have and for a function that does not exist.
 */
export function compileExpression(
	source: string,
	known: (name: string) => boolean,
	options: { utc?: boolean } = {}
): Expression {
	const names: string[] = [];
	const tree = parse(source, {
		column(name) {
			if (!known(name)) return undefined;
			const at = names.indexOf(name);
			return at < 0 ? names.push(name) - 1 : at;
		}
	});
	const functions = expressionFunctions();
	const env: Environment = { utc: !!options.utc, now: new Date() };
	type Run = (values: FormulaValue[]) => Argument;
	function build(node: Node): Run {
		switch (node.kind) {
			case 'value': {
				const { value } = node;
				return () => value;
			}
			case 'ref': {
				if (node.row !== 'this')
					throw new FormulaSyntaxError('A reference reads the same row only', 0);
				const { column } = node;
				return (values) => values[column];
			}
			case 'range':
				throw new FormulaSyntaxError('An expression has no ranges. Use "," between values', 0);
			case 'group':
				return build(node.inner);
			case 'unary': {
				const inner = build(node.inner);
				const { op } = node;
				if (op === '+') return (values) => single(inner(values));
				const factor = op === '-' ? -1 : 0.01;
				return (values) => {
					const v = toNumber(single(inner(values)), env);
					return v instanceof FormulaError ? v : v * factor;
				};
			}
			case 'binary': {
				const left = build(node.left);
				const right = build(node.right);
				const { op } = node;
				return (values) => {
					const a = single(left(values));
					if (a instanceof FormulaError) return a;
					const b = single(right(values));
					if (b instanceof FormulaError) return b;
					return binaryValue(op, a, b, env);
				};
			}
			case 'call': {
				const def = functions.get(node.name);
				if (!def) throw new FormulaSyntaxError(`Unknown function "${node.name}"`, 0);
				if (node.args.length < def.min || node.args.length > def.max) {
					const count = def.min === def.max ? `${def.min}` : `${def.min} to ${def.max}`;
					throw new FormulaSyntaxError(`${node.name} takes ${count} arguments`, 0);
				}
				const args = node.args.map(build);
				const { lazy, call, ranges } = def;
				if (lazy)
					return (values) =>
						lazy(
							args.map((arg) => () => arg(values)),
							env
						);
				return (values) => {
					const given = new Array<Argument>(args.length);
					for (let i = 0; i < args.length; i++) {
						const v = args[i](values);
						// A function of ranges gets one value as a range of one cell.
						given[i] = ranges && !(v instanceof Span) ? new Span(1, 1, () => v, '', new Map()) : v;
					}
					return call!(given, env);
				};
			}
		}
	}
	const run = build(tree);
	return {
		references: names,
		run(read) {
			const values = new Array<FormulaValue>(names.length);
			for (let i = 0; i < names.length; i++) values[i] = expressionValue(read(names[i]));
			try {
				return single(run(values));
			} catch {
				return formulaError('#VALUE!');
			}
		}
	};
}

/**
 * The expression as the formula of a cell of a file, with `ref` for the cell of each name. `undefined`
 * when a name has no cell there.
 */
export function expressionInFile(
	source: string,
	ref: (name: string) => string | undefined
): string | undefined {
	const names: string[] = [];
	const tree = parse(source, { column: (name) => names.push(name) - 1 });
	const text = print(tree, {
		reference: (node) => (node.kind === 'ref' ? (ref(names[node.column]) ?? null) : null),
		name: nameInFiles
	});
	return text ?? undefined;
}

/** The same text with each `[name]` replaced by the one that `rename` gives. Texts in quotes stay. */
export function renameReferences(source: string, rename: (name: string) => string | undefined) {
	let out = '';
	let at = 0;
	for (const span of referenceSpans(source)) {
		for (const part of [span.from, span.to]) {
			if (!part || !('field' in part)) continue;
			const next = rename(part.field);
			if (next === undefined) continue;
			out += source.slice(at, part.start) + `[${next}]`;
			at = part.end;
		}
	}
	return out + source.slice(at);
}
