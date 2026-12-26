/** A copy one level deep. What it does not know, such as an iterator, stays the same object. */
function copy(value: unknown): unknown {
	if (Array.isArray(value)) return [...value];
	if (value instanceof Set) return new Set(value);
	if (value instanceof Map) return new Map(value);
	return isRecord(value) ? { ...value } : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}

function isEqual(a: unknown, b: unknown): boolean {
	if (Array.isArray(a)) {
		return Array.isArray(b) && a.length === b.length && a.every((it, at) => Object.is(it, b[at]));
	}
	if (a instanceof Set) {
		return b instanceof Set && a.size === b.size && [...a].every((it) => b.has(it));
	}
	if (a instanceof Map) {
		return (
			b instanceof Map &&
			a.size === b.size &&
			[...a].every(([key, it]) => b.has(key) && Object.is(it, b.get(key)))
		);
	}
	if (!isRecord(a) || !isRecord(b)) return false;
	const keys = Object.keys(a);
	return (
		keys.length === Object.keys(b).length &&
		keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
	);
}

/**
 * Compares each new value with the one before it by its content: an array, a Set, a Map or a plain
 * object, such as the keys of a selection or a range of dates. The entries are compared as they are.
 */
export function sameContent(first: unknown): (next: unknown) => boolean {
	let last = first;
	// The parent can change its object in place and then give a copy. That is a new value.
	let content = copy(first);
	return (next) => {
		const same = isEqual(content, next) && isEqual(last, next);
		last = next;
		content = copy(next);
		return same;
	};
}
