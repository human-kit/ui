import { describe, expect, it } from 'vitest';
import {
	getRatingItemFill,
	getRatingItemProximities,
	getRatingValueFromItems,
	getRatingValueFromPointer,
	normalizeRatingCount,
	normalizeRatingPrecision,
	snapRatingValue
} from './rating-utils.js';

describe('rating utils', () => {
	it('keeps the precision between 0 and 1', () => {
		expect(normalizeRatingPrecision(0.5)).toBe(0.5);
		expect(normalizeRatingPrecision(0)).toBe(1);
		expect(normalizeRatingPrecision(2)).toBe(1);
		expect(normalizeRatingPrecision(Number.NaN)).toBe(1);
	});

	it('keeps the count a whole number of 1 or more', () => {
		expect(normalizeRatingCount(10)).toBe(10);
		expect(normalizeRatingCount(5.7)).toBe(5);
		expect(normalizeRatingCount(0)).toBe(5);
	});

	it('snaps a value to the scale, without the error of the binary fractions', () => {
		expect(snapRatingValue(2.3, 5, 0.5)).toBe(2.5);
		expect(snapRatingValue(2.2, 5, 0.5)).toBe(2);
		expect(snapRatingValue(0.1 + 0.2, 5, 0.1)).toBe(0.3);
		expect(snapRatingValue(9, 5, 1)).toBe(5);
		expect(snapRatingValue(-3, 5, 1)).toBe(0);
	});

	it('reads the value under the pointer from the left edge, or the right edge in RTL', () => {
		const rect = { left: 0, width: 100 };

		expect(getRatingValueFromPointer(10, rect, { count: 5, precision: 1, rtl: false })).toBe(1);
		expect(getRatingValueFromPointer(45, rect, { count: 5, precision: 1, rtl: false })).toBe(3);
		expect(getRatingValueFromPointer(100, rect, { count: 5, precision: 1, rtl: false })).toBe(5);
		expect(getRatingValueFromPointer(10, rect, { count: 5, precision: 1, rtl: true })).toBe(5);
	});

	it('gives one step to a press on the left edge, and never zero', () => {
		const rect = { left: 0, width: 100 };

		expect(getRatingValueFromPointer(0, rect, { count: 5, precision: 1, rtl: false })).toBe(1);
		expect(getRatingValueFromPointer(0, rect, { count: 5, precision: 0.5, rtl: false })).toBe(0.5);
	});

	it('fills one item from empty to full across one step of the value', () => {
		expect(getRatingItemFill(3, 2)).toBe(0);
		expect(getRatingItemFill(3, 2.5)).toBe(0.5);
		expect(getRatingItemFill(3, 3)).toBe(1);
		expect(getRatingItemFill(3, 4)).toBe(1);
	});

	it('reads the value of a drag from the rects of all the items', () => {
		// Three items of 10 px, with a gap of 10 px after each one.
		const rects = [0, 20, 40].map((left) => ({ left, width: 10 }));
		const whole = { precision: 1, rtl: false, lowest: 0 };

		expect(getRatingValueFromItems(-5, rects, whole)).toBe(0);
		expect(getRatingValueFromItems(-5, rects, { ...whole, lowest: 1 })).toBe(1);
		expect(getRatingValueFromItems(5, rects, whole)).toBe(1);
		expect(getRatingValueFromItems(15, rects, whole)).toBe(1);
		expect(getRatingValueFromItems(25, rects, whole)).toBe(2);
		expect(getRatingValueFromItems(90, rects, whole)).toBe(3);

		const half = { precision: 0.5, rtl: false, lowest: 0 };
		expect(getRatingValueFromItems(22, rects, half)).toBe(1.5);
		expect(getRatingValueFromItems(28, rects, half)).toBe(2);
	});

	it('mirrors the value of a drag in a right-to-left row', () => {
		// The first item is on the right.
		const rects = [40, 20, 0].map((left) => ({ left, width: 10 }));
		const options = { precision: 0.5, rtl: true, lowest: 0 };

		expect(getRatingValueFromItems(60, rects, options)).toBe(0);
		expect(getRatingValueFromItems(48, rects, options)).toBe(0.5);
		expect(getRatingValueFromItems(42, rects, options)).toBe(1);
		expect(getRatingValueFromItems(35, rects, options)).toBe(1);
		expect(getRatingValueFromItems(28, rects, options)).toBe(1.5);
		expect(getRatingValueFromItems(-10, rects, options)).toBe(3);
	});

	it('gives 1 to the item under the pointer and less to its neighbors, to 0 at two pitches', () => {
		// Items of 20 with a gap of 10: the centers are 30 apart.
		const rects = [0, 30, 60, 90, 120].map((left) => ({ left, width: 20 }));

		expect(getRatingItemProximities(70, rects)).toEqual([0, 0.5, 1, 0.5, 0]);
		// Between two centers the values move smoothly, not in steps.
		const between = getRatingItemProximities(85, rects);
		expect(between[2]).toBeCloseTo(0.854, 3);
		expect(between[3]).toBeCloseTo(0.854, 3);
		expect(between[1]).toBeCloseTo(0.146, 3);
		expect(between[4]).toBeCloseTo(0.146, 3);
		expect(between[0]).toBe(0);
	});

	it('measures a distance, thus a right-to-left row gives the same values', () => {
		const rects = [120, 90, 60, 30, 0].map((left) => ({ left, width: 20 }));

		expect(getRatingItemProximities(130, rects)).toEqual([1, 0.5, 0, 0, 0]);
		expect(getRatingItemProximities(10, rects)).toEqual([0, 0, 0, 0.5, 1]);
	});

	it('uses the width of one item as the pitch of a row of one item', () => {
		expect(getRatingItemProximities(10, [{ left: 0, width: 20 }])).toEqual([1]);
		expect(getRatingItemProximities(30, [{ left: 0, width: 20 }])).toEqual([0.5]);
		expect(getRatingItemProximities(10, [])).toEqual([]);
	});
});
