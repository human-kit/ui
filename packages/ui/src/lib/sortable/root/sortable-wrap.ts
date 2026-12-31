/** The geometry of a horizontal list that wraps to more than one line. */

import {
	getInsertionIndex,
	isPointerPastEnd,
	type SortablePoint,
	type SortableRect
} from './sortable-utils.js';

/** A line of the list: its band, and the range of its items in the list. */
export type SortableLine = { top: number; bottom: number; start: number; end: number };

/** How the list lays out its items: `justify` and `align` are 0 (start), 0.5 (center) or 1 (end). */
export type SortableWrap = {
	width: number;
	columnGap: number;
	rowGap: number;
	justify: number;
	align: number;
};

/** A copy of the list with `entry` at `index`. */
export function insertAt<T>(list: readonly T[], index: number, entry: T): T[] {
	return [...list.slice(0, index), entry, ...list.slice(index)];
}

/**
 * The lines of the list, from the rects of its items in order. `own` is the index of the dragged
 * item among them: it makes a line, but the ranges do not count it.
 */
export function getLines(rects: readonly SortableRect[], own = -1): SortableLine[] {
	const lines: SortableLine[] = [];
	let count = 0;
	rects.forEach((rect, index) => {
		let line = lines.at(-1);
		// A hidden item has no box: it makes no line.
		if (rect.height) {
			if (!line || rect.top >= line.bottom - 0.5) {
				line = { top: rect.top, bottom: rect.bottom, start: count, end: count };
				lines.push(line);
			}
			line.top = Math.min(line.top, rect.top);
			line.bottom = Math.max(line.bottom, rect.bottom);
		}
		if (index === own) return;
		count++;
		if (line) line.end = count;
	});
	return lines;
}

/**
 * Where the list puts items of these sizes, from the start of its content box, and the height of
 * its lines. Thus the items that make room go where the drop puts them, also to another line.
 */
export function wrapItems(
	sizes: ReadonlyArray<{ width: number; height: number }>,
	{ width, columnGap, rowGap, justify, align }: SortableWrap
): { places: SortablePoint[]; height: number } {
	const places: SortablePoint[] = [];
	let top = 0;
	let used = 0;
	let height = 0;
	let start = 0;
	const close = (end: number) => {
		let x = (width - used) * justify;
		for (let index = start; index < end; index++) {
			places.push({ x, y: top + (height - sizes[index].height) * align });
			if (sizes[index].width) x += sizes[index].width + columnGap;
		}
		start = end;
	};
	sizes.forEach((size, index) => {
		// A hidden item takes no space, and no gap.
		if (!size.width) return;
		let next = used ? used + columnGap + size.width : size.width;
		// Half a pixel: the sizes of the screen are rounded.
		if (used && next > width + 0.5) {
			close(index);
			top += height + rowGap;
			height = 0;
			next = size.width;
		}
		used = next;
		height = Math.max(height, size.height);
	});
	close(sizes.length);
	return { places, height: top + height };
}

/**
 * The index for a pointer in a list that wraps, and its line. The center of the item gives the
 * line, then its place in the line. The free space after a line is the end of that line, and the
 * space under the last line is the end of the list. The rects and the lines are those of the
 * pick-up: the answer does not depend on where the items are now, thus it cannot flicker.
 */
export function getWrappedIndex(
	pointer: SortablePoint,
	center: SortablePoint,
	rects: readonly SortableRect[],
	lines: readonly SortableLine[],
	rtl = false
): { index: number; line: SortableLine } {
	const last = lines[lines.length - 1];
	if (center.y > last.bottom) return { index: rects.length, line: last };
	const line =
		lines.find((entry, i) => center.y < (entry.bottom + (lines[i + 1]?.top ?? Infinity)) / 2) ??
		last;
	const own = rects.slice(line.start, line.end);
	const end = own.at(-1);
	const index =
		end && isPointerPastEnd(pointer, center, end, 'horizontal', rtl)
			? own.length
			: getInsertionIndex(center, own, 'horizontal', rtl);
	return { index: line.start + index, line };
}

/** `justify-content` or `align-items` as a share of the free space before the items. */
export function alignment(value: string): number {
	if (value.includes('center')) return 0.5;
	return value.includes('end') ? 1 : 0;
}
