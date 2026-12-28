import type { Field, FieldValue } from '../types.js';

/** The fields that the columns show: their `accessorKey`. */
export type ImportKey<A, E> = Field<A> &
	(E extends { accessorKey: infer K extends string } ? K : never);

/**
 * A row of a file. A field in `required` always has a value. A different field is absent when the file
 * has no column for it, or when its cell is blank.
 */
export type ImportRow<A, K, R> = {
	[P in K & R & string]: NonNullable<FieldValue<A, P>>;
} & { [P in Exclude<K, R> & string]?: FieldValue<A, P> } extends infer Row
	? { [P in keyof Row]: Row[P] }
	: never;

/** A cell with a wrong value. Its row is not in `rows`. */
export type ImportProblem<K> = {
	/** The number of the line in the file, from 1. */
	line: number;
	key: K;
	/** The text of the cell. */
	text: string;
	message: string;
};

export type ImportResult<A, K, R> = {
	rows: ImportRow<A, K, R>[];
	errors: ImportProblem<K>[];
	/** `undefined` for a pasted text. */
	fileName: string | undefined;
};
