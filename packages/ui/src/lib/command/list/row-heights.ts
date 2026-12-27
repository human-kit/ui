export type CommandRow = { key: string; isHeading: boolean; index: number };

const average = (list: number[]) => list.reduce((sum, one) => sum + one, 0) / (list.length || 1);

/**
 * The heights of the rows of a virtualized list. A row that did not render yet has the average of
 * the first rows that did. This estimate does not change after that: thousands of rows use it, so a
 * small change would move the whole list.
 *
 * A height here is the distance to the next row, thus it includes the space between them.
 */
export class RowHeights {
	readonly #known = new Map<string, number>();
	#item = 0;
	#heading = 0;

	clear() {
		this.#known.clear();
		this.#item = this.#heading = 0;
	}

	/** The top of each row, and the end of the last one. */
	offsets(rows: CommandRow[]): number[] {
		const tops = [0];
		for (const { key, isHeading } of rows) {
			const height = this.#known.get(key) ?? ((isHeading ? this.#heading : this.#item) || 40);
			tops.push(tops[tops.length - 1] + height);
		}
		return tops;
	}

	/** The row at a distance from the top. */
	rowAt(offsets: number[], top: number): number {
		let low = 0;
		let high = Math.max(0, offsets.length - 2);
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (offsets[middle] <= top) low = middle;
			else high = middle - 1;
		}
		return low;
	}

	/** Reads the rows in the page. Returns whether a height changed. */
	measure(elements: HTMLElement[]): boolean {
		let changed = false;
		const seen: { item: number[]; heading: number[] } = { item: [], heading: [] };
		const tops = elements.map((element) => element.getBoundingClientRect().top);
		for (let index = 0; index < elements.length - 1; index += 1) {
			const height = tops[index + 1] - tops[index];
			const key = elements[index].dataset.commandRow ?? '';
			if (height <= 0) continue;
			seen[key.startsWith('heading:') ? 'heading' : 'item'].push(height);
			if (Math.abs((this.#known.get(key) ?? 0) - height) < 0.5) continue;
			this.#known.set(key, height);
			changed = true;
		}
		this.#item ||= average(seen.item);
		this.#heading ||= average(seen.heading);
		return changed;
	}
}
