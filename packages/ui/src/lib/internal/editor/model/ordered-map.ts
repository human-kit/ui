type MapLike<T> = Record<string, T> | OrderedMap<T>;

/** A list of names and values that keeps its order, and that a schema reads its specs from. */
export class OrderedMap<T> {
	constructor(/** @internal */ readonly content: readonly (string | T)[]) {}

	get(key: string): T | undefined {
		const index = this.content.indexOf(key);
		return index < 0 ? undefined : (this.content[index + 1] as T);
	}

	forEach(f: (key: string, value: T) => void) {
		for (let i = 0; i < this.content.length; i += 2) {
			f(this.content[i] as string, this.content[i + 1] as T);
		}
	}

	remove(key: string): OrderedMap<T> {
		const index = this.content.indexOf(key);
		if (index < 0) return this;
		return new OrderedMap([...this.content.slice(0, index), ...this.content.slice(index + 2)]);
	}

	addToStart(key: string, value: T): OrderedMap<T> {
		return new OrderedMap([key, value, ...this.remove(key).content]);
	}

	addToEnd(key: string, value: T): OrderedMap<T> {
		return new OrderedMap([...this.remove(key).content, key, value]);
	}

	addBefore(place: string, key: string, value: T): OrderedMap<T> {
		const content = this.remove(key).content.slice();
		const index = content.indexOf(place);
		content.splice(index < 0 ? content.length : index, 0, key, value);
		return new OrderedMap(content);
	}

	update(key: string, value: T, newKey = key): OrderedMap<T> {
		const from = newKey == key ? this : this.remove(newKey);
		const index = from.content.indexOf(key);
		if (index < 0) return from.addToEnd(newKey, value);
		const content = from.content.slice();
		content.splice(index, 2, newKey, value);
		return new OrderedMap(content);
	}

	prepend(map: MapLike<T>): OrderedMap<T> {
		const first = OrderedMap.from(map);
		return new OrderedMap([...first.content, ...this.subtract(first).content]);
	}

	append(map: MapLike<T>): OrderedMap<T> {
		const last = OrderedMap.from(map);
		return new OrderedMap([...this.subtract(last).content, ...last.content]);
	}

	subtract(map: MapLike<T>): OrderedMap<T> {
		let result: OrderedMap<T> = this;
		OrderedMap.from(map).forEach((key) => (result = result.remove(key)));
		return result;
	}

	toObject(): Record<string, T> {
		const result: Record<string, T> = {};
		this.forEach((key, value) => (result[key] = value));
		return result;
	}

	get size() {
		return this.content.length >> 1;
	}

	static from<T>(value?: MapLike<T> | null): OrderedMap<T> {
		if (value && Array.isArray((value as unknown as OrderedMap<T>).content)) {
			// It can be the map of another copy of the same class.
			return value instanceof OrderedMap
				? value
				: new OrderedMap((value as unknown as OrderedMap<T>).content);
		}
		return new OrderedMap(
			Object.entries((value ?? {}) as { [key: string]: T }).flat() as (string | T)[]
		);
	}
}
