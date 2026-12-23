/**
 * One value for each key of a `classes` prop. An element reads only its own key, thus a change of
 * one key does no work in the elements of the others, also when the whole object is new.
 */
export function classNames<K extends string>(
	keys: readonly K[],
	read: () => { readonly [key in K]?: string } | undefined
): { readonly [key in K]: string | undefined } {
	const names = {} as { readonly [key in K]: string | undefined };
	for (const key of keys) {
		const value = $derived(read()?.[key]);
		Object.defineProperty(names, key, { get: () => value });
	}
	return names;
}
