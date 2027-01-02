/** The value of one step. A precision above 1, or a precision that is not a number, becomes 1. */
export function normalizeRatingPrecision(precision: number): number {
	if (!Number.isFinite(precision) || precision <= 0 || precision > 1) return 1;
	return precision;
}

/** The count of stars. A count below 1, or a count that is not a number, becomes 5. */
export function normalizeRatingCount(count: number): number {
	if (!Number.isFinite(count) || count < 1) return 5;
	return Math.floor(count);
}

/**
 * The nearest value on the scale. The result is a multiple of the precision, between 0 and the
 * count. The multiplication removes the error of the binary fractions: 0.1 + 0.2 is 0.30000000004,
 * and a rating of 0.3 must stay 0.3.
 */
export function snapRatingValue(value: number, count: number, precision: number): number {
	if (!Number.isFinite(value)) return 0;
	const steps = Math.round(value / precision);
	// The small term is for a precision like 0.1, where the division can be a little too low.
	const maxSteps = Math.floor(count / precision + 1e-6);
	const clamped = Math.min(Math.max(steps, 0), maxSteps);
	const decimals = getDecimalCount(precision);
	return Number((clamped * precision).toFixed(decimals));
}

function getDecimalCount(precision: number): number {
	const text = String(precision);
	const dot = text.indexOf('.');
	return dot === -1 ? 0 : Math.min(text.length - dot - 1, 10);
}

/**
 * The value under the pointer. The measure starts at the left edge of the row, or at the right
 * edge in a right-to-left context. The value is always at least one step: a press on the first
 * star gives one star, and never zero.
 */
export function getRatingValueFromPointer(
	clientX: number,
	rect: { left: number; width: number },
	options: { count: number; precision: number; rtl: boolean }
): number {
	const { count, precision, rtl } = options;
	if (rect.width <= 0) return precision;
	const distance = rtl ? rect.left + rect.width - clientX : clientX - rect.left;
	const fraction = Math.min(Math.max(distance / rect.width, 0), 1);
	const raw = Math.ceil((fraction * count) / precision) * precision;
	return Math.max(snapRatingValue(raw, count, precision), precision);
}

/**
 * How much of one star the value fills, from 0 to 1. The star at 3 is full while the value is 3
 * or more, it is empty at 2 or less, and it is half full at 2.5.
 */
export function getRatingItemFill(itemValue: number, value: number): number {
	const fill = value - (itemValue - 1);
	return Math.min(Math.max(fill, 0), 1);
}

/**
 * The value under the pointer during a drag, measured on the rects of all the items in index
 * order. A finger keeps sending its moves to the item it pressed first, thus the event target
 * says nothing: the position does. Before the first item the value is `lowest`, in the gap
 * between two items it is the item before the gap, and after the last item it is the count.
 */
export function getRatingValueFromItems(
	clientX: number,
	rects: ReadonlyArray<{ left: number; width: number }>,
	options: { precision: number; rtl: boolean; lowest: number }
): number {
	const { precision, rtl, lowest } = options;
	const count = rects.length;
	for (let index = 0; index < count; index += 1) {
		const rect = rects[index];
		const right = rect.left + rect.width;
		// A right-to-left row is mirrored: its items start at their right edge.
		if (rtl ? clientX > right : clientX < rect.left) return index === 0 ? lowest : index;
		if (rtl ? clientX < rect.left : clientX > right) continue;
		if (precision === 1) return index + 1;
		const inside = getRatingValueFromPointer(clientX, rect, { count: 1, precision, rtl });
		return snapRatingValue(index + inside, count, precision);
	}
	return count;
}

/** The reach of the magnification, in item pitches: past it an item is at 0. */
export const RATING_PROXIMITY_REACH = 2;

/**
 * How near the pointer is to each item, from 0 to 1, for a dock-style magnification. 1 is the
 * item whose center is under the pointer. A cosine falls off to 0 at two pitches from the
 * center, thus the values move smoothly with the pointer and the neighbors of an item are at
 * 0.5. The pitch is the distance between two item centers, so a gap counts as part of the item.
 * The measure is a distance, thus it is the same in a right-to-left row.
 */
export function getRatingItemProximities(
	clientX: number,
	rects: ReadonlyArray<{ left: number; width: number }>
): number[] {
	const count = rects.length;
	if (count === 0) return [];
	const centers = rects.map((rect) => rect.left + rect.width / 2);
	const pitch =
		count > 1 ? Math.abs(centers[count - 1] - centers[0]) / (count - 1) : rects[0].width;
	return centers.map((center) => {
		if (pitch <= 0) return 0;
		const distance = Math.abs(clientX - center) / pitch;
		if (distance >= RATING_PROXIMITY_REACH) return 0;
		const proximity = (1 + Math.cos((Math.PI * distance) / RATING_PROXIMITY_REACH)) / 2;
		// Three decimals keep the inline style short; nobody sees a thousandth of a scale.
		return Math.round(proximity * 1000) / 1000;
	});
}
