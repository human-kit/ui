/**
 * The items that hold a query in one of their texts: the texts that start with it first, then
 * those with a word that starts with it, then the others. The order of each group stays.
 */
export function byMatch<T>(items: readonly T[], query: string, texts: (item: T) => string[]): T[] {
	const q = query.toLowerCase();
	const place = (item: T) =>
		Math.min(
			...texts(item).map((text) => {
				const low = text.toLowerCase();
				if (low.startsWith(q)) return 0;
				if (low.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(q))) return 1;
				return low.includes(q) ? 2 : 3;
			})
		);
	return items
		.map((item) => ({ item, at: place(item) }))
		.filter(({ at }) => at < 3)
		.sort((a, b) => a.at - b.at)
		.map(({ item }) => item);
}
