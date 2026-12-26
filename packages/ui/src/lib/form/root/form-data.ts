/** The path of a name, with dots only: `items[0].sku` is `items.0.sku`, and `tags[]` is `tags`. */
export function toPath(name: string): string {
	return name.replace(/\[([^\]]*)\]/g, '.$1').replace(/^\.|\.$/g, '');
}

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * The entries of a `FormData` as an object. `address.city` and `items[0].sku` make objects and
 * lists. A name that comes more than one time makes a list, and a name with `[]` at the end always
 * makes one. An empty file input gives nothing.
 */
export function formDataToObject(data: FormData): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const name of new Set(data.keys())) {
		const entries = data
			.getAll(name)
			.filter((entry) => typeof entry === 'string' || entry.size > 0 || entry.name !== '');
		const list = name.endsWith('[]');
		if (!entries.length && !list) continue;
		const keys = toPath(name).split('.');
		if (keys.some((key) => UNSAFE.has(key))) continue;

		let target = result;
		keys.forEach((key, index) => {
			if (index === keys.length - 1) {
				target[key] = list || entries.length > 1 ? entries : entries[0];
				return;
			}
			const next = target[key];
			if (typeof next !== 'object' || next === null) {
				target[key] = /^\d+$/.test(keys[index + 1]) ? [] : {};
			}
			target = target[key] as Record<string, unknown>;
		});
	}
	return result;
}
