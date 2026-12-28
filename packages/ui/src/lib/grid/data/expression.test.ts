import { describe, expect, it } from 'vitest';
import {
	compileExpression,
	FormulaError,
	FormulaSyntaxError,
	renameReferences
} from './expression.js';

const row: Record<string, unknown> = { price: 10, units: 3, name: 'Ada', none: null, big: 5n };
const run = (source: string) =>
	compileExpression(source, (name) => name in row).run((name) => row[name]);

describe('expression', () => {
	it('computes with the values of one row and the functions of the formulas', () => {
		expect(run('[price] * [units]')).toBe(30);
		expect(run('[price] + [big] - [none]')).toBe(15);
		expect(run('SUM([price], [units], 2)')).toBe(15);
		expect(run('IF([price] > 5, [name] & "!", "")')).toBe('Ada!');
		expect(run('-[price] + 50%')).toBe(-9.5);
	});

	it('lists each reference one time', () => {
		expect(compileExpression('[price] + [price] * [units]', () => true).references).toEqual([
			'price',
			'units'
		]);
	});

	it('gives an error as a value', () => {
		const zero = run('[price] / 0');
		expect(zero).toBeInstanceOf(FormulaError);
		expect((zero as FormulaError).code).toBe('#DIV/0!');
		expect((run('[name] * 2') as FormulaError).code).toBe('#VALUE!');
	});

	it.each(['1 +', '[nope]', 'NOPE(1)', 'ROUND()', 'SUM([price]:[units])', '[price#1]', '(1'])(
		'rejects %s',
		(source) => {
			expect(() => run(source)).toThrow(FormulaSyntaxError);
		}
	);

	it('renames references and keeps texts in quotes', () => {
		const names: Record<string, string> = { Price: 'price', Units: 'units' };
		expect(renameReferences('[Price]*[Units] & "[Price]"', (name) => names[name])).toBe(
			'[price]*[units] & "[Price]"'
		);
	});
});
