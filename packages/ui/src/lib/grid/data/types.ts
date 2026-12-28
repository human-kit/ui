/**
 * The shared types of the data engine. All of them come from the type of the items, so the code of the
 * application needs no annotation.
 */
export type Key = string | number;
/** A value that the engine can compare, show and export. */
export type Scalar = string | number | bigint | boolean | Date;
/** A date (`2024-03-05`), with or without a time. */
export type IsoDate =
	`${number}-${number}-${number}` | `${number}-${number}-${number}${'T' | ' '}${string}`;
/** The names of the fields of a row. For a union of rows, the names of each member. */
export type Field<R> = R extends unknown ? Extract<keyof R, string> : never;
/** The value of a field, from each member of a union that has it. */
export type Value<R, K> = R extends unknown ? (K extends keyof R ? R[K] : never) : never;
/** The value of a field without `null` and `undefined`. */
export type Present<R, K> = NonNullable<Value<R, K>>;
/** The fields whose values are all of type `V`. Optional and nullable fields count. */
export type FieldOf<R, V> = {
	[K in Field<R>]: [Present<R, K>] extends [never]
		? never
		: [Present<R, K>] extends [V]
			? K
			: never;
}[Field<R>];

/** What a change of the list did. `applyChanges` gives it. All positions are in ascending order. */
export type RowChange<R> = {
	items: readonly R[];
	/** Positions in `items`. */
	added: readonly number[];
	updated: readonly number[];
	/** Positions in the list before the change. */
	removed: readonly number[];
};

/** A rectangle of cells by their positions in the view. Both ends are part of it. */
export type Area = { top: number; left: number; bottom: number; right: number };
