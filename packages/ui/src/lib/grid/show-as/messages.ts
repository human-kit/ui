import type { ShowValuesMode } from '../user-columns.js';

export type GridShowValuesMessages = {
	/** The submenu of the menu of a column. */
	showAs: string;
	raw: string;
	percentOfTotal: string;
	percentOfParent: string;
	difference: string;
	differenceFirst: string;
	percentDifference: string;
	percentDifferenceFirst: string;
	runningTotal: string;
	percentRunningTotal: string;
	rank: string;
	rankAscending: string;
	/** The short text in the header, after the name. */
	short: Record<ShowValuesMode, string>;
	changed: (name: string, how: string) => string;
	restored: (name: string) => string;
};

export const en: GridShowValuesMessages = {
	showAs: 'Show values as',
	raw: 'The value',
	percentOfTotal: '% of the total',
	percentOfParent: '% of the parent group',
	difference: 'Difference from the row above',
	differenceFirst: 'Difference from the first row',
	percentDifference: '% difference from the row above',
	percentDifferenceFirst: '% difference from the first row',
	runningTotal: 'Running total',
	percentRunningTotal: '% running total',
	rank: 'Rank, largest first',
	rankAscending: 'Rank, smallest first',
	short: {
		percentOfTotal: '%',
		percentOfParent: '% group',
		difference: 'difference',
		percentDifference: '% difference',
		runningTotal: 'running total',
		percentRunningTotal: '% running total',
		rank: 'rank'
	},
	changed: (name, how) => `${name} shows as ${how}`,
	restored: (name) => `${name} shows its value`
};

export const es: GridShowValuesMessages = {
	showAs: 'Mostrar valores como',
	raw: 'El valor',
	percentOfTotal: '% del total',
	percentOfParent: '% del grupo superior',
	difference: 'Diferencia con la fila anterior',
	differenceFirst: 'Diferencia con la primera fila',
	percentDifference: '% de diferencia con la fila anterior',
	percentDifferenceFirst: '% de diferencia con la primera fila',
	runningTotal: 'Total acumulado',
	percentRunningTotal: '% acumulado',
	rank: 'Posición, mayor primero',
	rankAscending: 'Posición, menor primero',
	short: {
		percentOfTotal: '%',
		percentOfParent: '% grupo',
		difference: 'diferencia',
		percentDifference: '% de diferencia',
		runningTotal: 'acumulado',
		percentRunningTotal: '% acumulado',
		rank: 'posición'
	},
	changed: (name, how) => `${name} se muestra como ${how}`,
	restored: (name) => `${name} muestra su valor`
};
