/**
 * A stable merge sort that stops now and then, so that a long sort does not block the page. Run it with a
 * generator that reads the clock between two steps.
 */
export function* sortSliced<E>(
	list: E[],
	compare: (a: E, b: E) => number
): Generator<undefined, E[]> {
	const RUN = 1024;
	if (list.length <= RUN * 4) return list.sort(compare);
	let from = list;
	for (let start = 0; start < from.length; start += RUN) {
		const part = from.slice(start, start + RUN).sort(compare);
		for (let k = 0; k < part.length; k++) from[start + k] = part[k];
		yield;
	}
	let to = new Array<E>(list.length);
	for (let width = RUN; width < list.length; width *= 2) {
		for (let start = 0; start < list.length; start += width * 2) {
			const middle = Math.min(start + width, list.length),
				end = Math.min(start + width * 2, list.length);
			let a = start,
				b = middle;
			for (let k = start; k < end; k++) {
				to[k] = b >= end || (a < middle && compare(from[a], from[b]) <= 0) ? from[a++] : from[b++];
				if ((k & 1023) === 1023) yield;
			}
		}
		[from, to] = [to, from];
	}
	return from;
}
