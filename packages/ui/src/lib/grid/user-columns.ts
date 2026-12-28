/**
 * The types of the columns that a person makes or changes: copies, calculated columns, names and the way
 * that values show. They have no code, so a grid without those modules does not load anything.
 */

/** The id of a copy of the column `I`. */
export type CopyId<I extends string = string> = `${I}~${number}`;
/** The id of a calculated column. */
export type CalculatedId = `calc:${string}`;

export type ColumnCopy<I extends string = string> = {
	id: CopyId<I>;
	/** The column that it copies. */
	of: I;
};

/** How a calculated value shows. */
export type CalculatedFormat = 'auto' | 'number' | 'integer' | 'percent' | 'currency' | 'text';

export type CalculatedColumn<I extends string = string> = {
	id: CalculatedId;
	header: string;
	/** `[id]` is the value of a column of the same row, such as `[price] * [units]`. */
	expression: string;
	/** `'auto'` (the default) takes the form of the value. */
	format?: CalculatedFormat;
	/** The digits after the decimal point, for `'number'`, `'percent'` and `'currency'`. */
	decimals?: number;
	/** The code of the currency, for `'currency'`, such as `'EUR'`. */
	currency?: string;
	/** The total of each group. */
	aggregate?: 'sum' | 'avg' | 'min' | 'max' | 'count';
	/** The column shows at the end of this one. Without it, at the end of the grid. */
	after?: I;
	/** The user cannot change or remove it. */
	readOnly?: boolean;
};

/** The name that a person gave to each column. A column with no entry has the name of the application. */
export type ColumnNames<I extends string = string> = Partial<Record<I, string>>;

export type ShowValuesMode =
	| 'percentOfTotal'
	| 'percentOfParent'
	| 'difference'
	| 'percentDifference'
	| 'runningTotal'
	| 'percentRunningTotal'
	| 'rank';

export type ShowValuesAs =
	| ShowValuesMode
	| {
			as: ShowValuesMode;
			/** The row that a difference compares with: the one before (the default) or the first one. */
			from?: 'previous' | 'first';
			/** The order of a rank. `'descending'` (the default) gives 1 to the largest value. */
			order?: 'ascending' | 'descending';
			/** The digits after the decimal point of a percent. Default 1. */
			decimals?: number;
	  };

/** How the values of each column show. `null` takes away the one of the column definition. */
export type ShownValues<I extends string = string> = Partial<Record<I, ShowValuesAs | null>>;

/** How a new total of a group goes to its rows. */
export type SpreadMode = 'proportional' | 'equal';
