/**
 * The model of a pivot, as data that JSON can hold. The types get each field, date part and aggregate from
 * the rows, so a wrong one does not compile.
 */
import type { AggregateFor } from '../data/aggregate.js';
import type { Expansion } from '../data/flat.js';
import type { ShowPivotAs } from '../data/show-as.js';
import type { Field, IsoDate, Present, Scalar } from '../data/types.js';

/** A part of a date as a level of a pivot. `'week'` is the ISO week, such as `2024-W07`. */
export type DatePart = 'year' | 'quarter' | 'month' | 'week' | 'day';

export type { ShowPivotAs };

// A field of dates: a `Date`, a text of a date, or a text that can be one.
type IsDateLike<V> = [V] extends [Date]
	? true
	: [V] extends [string]
		? string extends V
			? true
			: [V] extends [IsoDate]
				? true
				: false
		: false;

type LevelOf<R, K> = [Present<R, K & Field<R>>] extends [never]
	? never
	: [Present<R, K & Field<R>>] extends [Scalar]
		? IsDateLike<Present<R, K & Field<R>>> extends true
			? K | { field: K; by?: DatePart }
			: K | { field: K; by?: never }
		: never;

/** One level of rows or columns: a field, or a field of dates with a part of the date. */
export type PivotField<R> = { [K in Field<R>]: LevelOf<R, K> }[Field<R>];

type FilterValueOf<V> = [V] extends [Date] ? IsoDate : [V] extends [bigint] ? `${bigint}` : V;

type FilterOf<R, K> = [Present<R, K & Field<R>>] extends [never]
	? never
	: [Present<R, K & Field<R>>] extends [Scalar]
		? | {
					field: K;
					by?: never;
					/** The values that stay. Without it, all of them. `null` is the empty value. */
					values?: readonly (FilterValueOf<Present<R, K & Field<R>>> | null)[];
			  }
			| (IsDateLike<Present<R, K & Field<R>>> extends true
					? {
							field: K;
							by: 'year' | 'quarter' | 'month';
							values?: readonly (number | null)[];
						}
					: never)
			| (IsDateLike<Present<R, K & Field<R>>> extends true
					? { field: K; by: 'week' | 'day'; values?: readonly (string | null)[] }
					: never)
		: never;

/** A filter of the items before the pivot. */
export type PivotFilter<R> = { [K in Field<R>]: FilterOf<R, K> }[Field<R>];

/** How a value shows, such as a part of the total. */
type ShowOfValue = {
	showAs?: ShowPivotAs;
	/** The members of a difference, a running total and a rank. The default is `'rows'`. */
	along?: 'rows' | 'columns';
};

type ValueOfField<R, K> = [Present<R, K & Field<R>>] extends [never]
	? never
	: {
			field: K;
			fn: AggregateFor<Present<R, K & Field<R>>>;
			/** The text in the headers. The default tells the aggregate and the field. */
			label?: string;
		} & ([Present<R, K & Field<R>>] extends [number | bigint]
			? ShowOfValue
			: { showAs?: never; along?: never });

/** One value of a pivot: a field and an aggregate that accepts its type. */
export type PivotValue<R> =
	| { [K in Field<R>]: ValueOfField<R, K> }[Field<R>]
	/** The number of rows. */
	| ({ field?: never; fn: 'count'; label?: string } & ShowOfValue);

/**
 * A pivot of the rows of a grid. `R` is the type of the rows, with the computed columns.
 */
export type PivotModel<R = unknown> = {
	/** `false` shows the plain rows, and keeps the fields. The default is `true`. */
	active?: boolean;
	rows?: PivotField<R>[];
	columns?: PivotField<R>[];
	values?: PivotValue<R>[];
	filters?: PivotFilter<R>[];
	/** `column` is the id of a column of the pivot: `'pv:rows'` for the names of the rows. */
	sort?: { column: string; direction: 'ascending' | 'descending' };
	/** Which row groups are open. The default is all. */
	expanded?: Expansion;
	/** The ids of the collapsed column groups. */
	collapsed?: string[];
	/** The line and the column with the totals of all. The default is both. */
	totals?: { rows?: boolean; columns?: boolean };
	/**
	 * The totals of the groups. `rows` (default `true`): a group row shows its totals. `columns` (default
	 * `false`): a column of totals after each open group. A collapsed group always shows its total.
	 */
	subtotals?: { rows?: boolean; columns?: boolean };
};

/** The model as the code of the module reads it, without the types of the rows. */
export type AnyPivotModel = {
	active?: boolean;
	rows?: (string | { field: string; by?: DatePart })[];
	columns?: (string | { field: string; by?: DatePart })[];
	values?: {
		field?: string;
		fn: 'sum' | 'avg' | 'min' | 'max' | 'count' | 'first' | 'last';
		label?: string;
		showAs?: ShowPivotAs;
		along?: 'rows' | 'columns';
	}[];
	filters?: { field: string; by?: DatePart; values?: readonly unknown[] }[];
	sort?: { column: string; direction: 'ascending' | 'descending' };
	expanded?: Expansion;
	collapsed?: string[];
	totals?: { rows?: boolean; columns?: boolean };
	subtotals?: { rows?: boolean; columns?: boolean };
};

export const levelOf = (
	given: string | { field: string; by?: DatePart }
): { field: string; by?: DatePart } => (typeof given === 'string' ? { field: given } : given);
