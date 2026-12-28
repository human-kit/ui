/** The messages of formulas, in English and Spanish. */
import type { FormulaErrorCode } from '../data/formula.js';

export type GridFormulaMessages = {
	/** The name of the editor of a cell. */
	formulaOf(cell: string): string;
	/** The name of the formula bar. */
	bar: string;
	/** The part of the bar that tells the cell. */
	noCell: string;
	suggestions: string;
	/** The kind of a suggestion. */
	field: string;
	/** Why a cell shows an error. */
	errors: Record<FormulaErrorCode, string>;
	/** A formula that the grid cannot read, with the reason. */
	invalid(reason: string): string;
	/** The reasons of the reader, which are in English. */
	reason(english: string): string;
	/** A value for a cell of a column with a formula. */
	columnFormula: string;
	/** A press on the box of a boolean that shows a formula. */
	boxFormula: string;
	wholeColumn: string;
	cancel: string;
	accept: string;
	removed(cell: string): string;
	/** A reference that the arrow keys or the pointer put in the formula. */
	picked(reference: string): string;
	/** The names of the kinds of the arguments of a function. */
	kinds: Record<'number' | 'text' | 'boolean' | 'date' | 'value' | 'list', string>;
};

export const en: GridFormulaMessages = {
	formulaOf: (cell) => `Formula of ${cell}`,
	bar: 'Formula bar',
	noCell: 'No cell',
	suggestions: 'Suggestions',
	field: 'Field',
	errors: {
		'#DIV/0!': 'The formula divides by zero.',
		'#REF!': 'The formula refers to a row or a cell that is not there.',
		'#NAME?': 'The formula has a name that no function has.',
		'#VALUE!': 'A value in the formula has the wrong type.',
		'#CIRC!': 'The formula reads its own cell.',
		'#NUM!': 'The result is not a number that fits.',
		'#N/A': 'The formula did not find a value.'
	},
	invalid: (reason) => `The formula is not correct. ${reason}`,
	reason: (english) => english,
	columnFormula: 'The column has a formula. Change it in the formula bar.',
	boxFormula: 'This box shows a formula. Change it in the formula bar.',
	wholeColumn: 'Whole column',
	cancel: 'Cancel',
	accept: 'Accept',
	removed: (cell) => `${cell}: formula removed`,
	picked: (reference) => `${reference} added`,
	kinds: {
		number: 'number',
		text: 'text',
		boolean: 'condition',
		date: 'date',
		value: 'value',
		list: 'range'
	}
};

const reasons: [english: RegExp, spanish: string][] = [
	[/^Unknown field "(.*)"$/, 'No hay un campo «$1».'],
	[/^Unexpected "(.*)"$/, 'No se esperaba «$1».'],
	[/^The formula stops too soon$/, 'La fórmula está incompleta.'],
	[/^A "\)" is missing$/, 'Falta un «)».'],
	[/^A "," or a "\)" is missing$/, 'Falta una «,» o un «)».'],
	[/^A range has a reference on each side$/, 'Un rango tiene una referencia a cada lado.'],
	[/^Use a \[field\] reference here$/, 'Aquí va una referencia [campo].'],
	[/^(\S+) takes (.*) to (.*) arguments$/, '$1 lleva de $2 a $3 argumentos.'],
	[/^(\S+) takes (.*) arguments$/, '$1 lleva $2 argumentos.'],
	[
		/^The formula is too deep$|^The formula has too many levels$/,
		'La fórmula tiene demasiados niveles.'
	],
	[/^A formula has (\d+) characters at most$/, 'Una fórmula tiene como máximo $1 caracteres.']
];

export const es: GridFormulaMessages = {
	formulaOf: (cell) => `Fórmula de ${cell}`,
	bar: 'Barra de fórmulas',
	noCell: 'Sin celda',
	suggestions: 'Sugerencias',
	field: 'Campo',
	errors: {
		'#DIV/0!': 'La fórmula divide por cero.',
		'#REF!': 'La fórmula apunta a una fila o una celda que no está.',
		'#NAME?': 'La fórmula usa un nombre que no es de ninguna función.',
		'#VALUE!': 'Un valor de la fórmula es de otro tipo.',
		'#CIRC!': 'La fórmula se lee a sí misma.',
		'#NUM!': 'El resultado no es un número posible.',
		'#N/A': 'La fórmula no encontró el valor.'
	},
	invalid: (reason) => `La fórmula no es correcta. ${reason}`,
	reason(english) {
		const found = reasons.find(([pattern]) => pattern.test(english));
		return found ? english.replace(found[0], found[1]) : english;
	},
	columnFormula: 'La columna tiene una fórmula. Se cambia en la barra de fórmulas.',
	boxFormula: 'Esta casilla muestra una fórmula. Se cambia en la barra de fórmulas.',
	wholeColumn: 'Toda la columna',
	cancel: 'Cancelar',
	accept: 'Aceptar',
	removed: (cell) => `${cell}: fórmula quitada`,
	picked: (reference) => `${reference} agregado`,
	kinds: {
		number: 'número',
		text: 'texto',
		boolean: 'condición',
		date: 'fecha',
		value: 'valor',
		list: 'rango'
	}
};
