/** What a total reads from a column. */
type Totaled = { id: string; accessorKey?: string; accessor?: unknown; aggregate?: unknown };

/**
 * Tells when the columns can give different totals: a column with a total comes, goes or changes how it
 * reads or adds its values. The grid can get new columns without a new pass over the rows.
 */
export function totalsWatch(columns: () => readonly Totaled[]) {
	let seen: unknown;
	let parts: unknown[] = [];
	return (): boolean => {
		const now = columns();
		if (now === seen) return false;
		seen = now;
		const next = now.flatMap((c) =>
			c.aggregate ? [c.id, c.accessorKey, c.accessor, c.aggregate] : []
		);
		const same = next.length === parts.length && next.every((part, i) => part === parts[i]);
		parts = next;
		return !same;
	};
}
