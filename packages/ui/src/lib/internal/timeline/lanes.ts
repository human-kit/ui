/** Where overlapping bars go, for every component that puts bars on a time axis. */

export type Interval = { start: number; end: number };

/** The place of a bar across the axis: its first column, how many it takes, and out of how many. */
export type ColumnSlot = { column: number; span: number; columns: number };

/**
 * Puts bars that overlap side by side. Bars that touch do not overlap. A bar takes the free
 * columns after its own, thus it is as wide as it can be. The result has the order of `items`.
 */
export function layoutColumns(items: readonly Interval[]): ColumnSlot[] {
	const slots: ColumnSlot[] = new Array(items.length);
	const order = items.map((_, index) => index).sort((a, b) => compare(items[a], items[b]));

	let cluster: number[] = [];
	let clusterEnd = -Infinity;

	const close = () => {
		const columns = Math.max(0, ...cluster.map((index) => slots[index].column + 1));
		for (const index of cluster) {
			const slot = slots[index];
			slot.columns = columns;
			// Widen to the next column with a bar at the same time.
			let next = columns;
			for (const other of cluster) {
				const { column } = slots[other];
				if (column > slot.column && column < next && overlap(items[index], items[other])) {
					next = column;
				}
			}
			slot.span = next - slot.column;
		}
		cluster = [];
	};

	let ends: number[] = [];
	for (const index of order) {
		const item = items[index];
		if (item.start >= clusterEnd) {
			close();
			ends = [];
			clusterEnd = -Infinity;
		}
		let column = ends.findIndex((end) => end <= item.start);
		if (column < 0) column = ends.length;
		ends[column] = item.end;
		slots[index] = { column, span: 1, columns: 1 };
		cluster.push(index);
		clusterEnd = Math.max(clusterEnd, item.end);
	}
	close();
	return slots;
}

/**
 * Puts bars that overlap one below the other, each in the first lane with room for it. `end` is
 * the first place after the bar. The items must be in the order of importance: an earlier item
 * takes a lane first.
 */
export function layoutLanes(items: readonly Interval[]): number[] {
	const lanes: Interval[][] = [];
	return items.map((item) => {
		let lane = lanes.findIndex((bars) => !bars.some((bar) => overlap(bar, item)));
		if (lane < 0) lane = lanes.push([]) - 1;
		lanes[lane].push(item);
		return lane;
	});
}

export function overlap(a: Interval, b: Interval): boolean {
	return a.start < b.end && b.start < a.end;
}

/** Earlier first, and then longer first. */
export function compare(a: Interval, b: Interval): number {
	return a.start - b.start || b.end - a.end;
}
