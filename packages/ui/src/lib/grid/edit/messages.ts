/** The messages of the editors, in English and Spanish. */
import type { GridEditMessages } from '../core.js';

export const en: GridEditMessages = {
	required: 'A value is necessary',
	invalid: 'The value is not valid',
	number: 'Not a number',
	integer: 'Not a whole number',
	boolean: 'Not true or false',
	date: 'Not a date',
	option: 'Not one of the options',
	noOptions: 'No options',
	min: (min) => `The smallest value is ${min}`,
	max: (max) => `The largest value is ${max}`,
	gone: 'The row is not in the list',
	invalidCell: (cell, message) => `${cell}: ${message}`,
	discardedCell: (cell, message) => `${cell}: change not saved. ${message}`,
	failedCell: (cell, message) => `${cell}: could not save. ${message}`,
	undone: 'Change undone',
	redone: 'Change done again',
	applied: (n, t = `${n}`) => (n === 1 ? '1 change sent' : `${t} changes sent`),
	discarded: (n, t = `${n}`) => (n === 1 ? '1 change discarded' : `${t} changes discarded`)
};

export const es: GridEditMessages = {
	required: 'Hace falta un valor',
	invalid: 'El valor no es válido',
	number: 'No es un número',
	integer: 'No es un número entero',
	boolean: 'No es verdadero ni falso',
	date: 'No es una fecha',
	option: 'No es una de las opciones',
	noOptions: 'No hay opciones',
	min: (min) => `El valor mínimo es ${min}`,
	max: (max) => `El valor máximo es ${max}`,
	gone: 'La fila no está en la lista',
	invalidCell: (cell, message) => `${cell}: ${message}`,
	discardedCell: (cell, message) => `${cell}: cambio no guardado. ${message}`,
	failedCell: (cell, message) => `${cell}: no se pudo guardar. ${message}`,
	undone: 'Cambio deshecho',
	redone: 'Cambio rehecho',
	applied: (n, t = `${n}`) => (n === 1 ? '1 cambio enviado' : `${t} cambios enviados`),
	discarded: (n, t = `${n}`) => (n === 1 ? '1 cambio descartado' : `${t} cambios descartados`)
};
