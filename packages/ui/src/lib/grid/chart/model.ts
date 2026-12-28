/** The model of a chart of a grid. It is plain data: you can save it and give it back. */

export type ChartType = 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'combined';
/**
 * Where the data comes from: all the filtered rows, the selected cells, the groups of the rows or the
 * pivot.
 */
export type ChartSource = 'rows' | 'range' | 'groups' | 'pivot';
export type ChartAggregate = 'sum' | 'avg' | 'min' | 'max' | 'count';

/** The series that counts the rows. */
export const COUNT = '$count';

/**
 * What a chart shows. `I` are the ids of the columns. Each member is optional: the grid guesses the
 * ones that are not there.
 */
export type ChartModel<I extends string = string> = {
	source?: ChartSource;
	type?: ChartType;
	/** The column of the categories. In a scatter chart, the column of the x values. */
	category?: I;
	/** The columns of the values. `'$count'` counts the rows. */
	series?: readonly (I | typeof COUNT)[];
	/** The summary of the values of a category. The default is the `aggregate` of each column, or `sum`. */
	aggregate?: ChartAggregate;
	stacked?: boolean;
	/** Horizontal bars. */
	horizontal?: boolean;
	/** For `combined`: the series that show as lines. The default is the last one. */
	lines?: readonly (I | typeof COUNT)[];
	title?: string;
	/** The default is `true` with two or more series. */
	legend?: boolean;
	categoryTitle?: string;
	valueTitle?: string;
	/** A click on a category filters the grid. It needs `filtering`. */
	crossFilter?: boolean;
};
