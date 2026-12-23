/**
 * The scroll of a server-rendered time grid before the first paint.
 *
 * The server cannot scroll. Without help, the browser paints the grid at its first hour, and the
 * hydration then scrolls it to `scrollTime` and to the date of the root: everything in the box
 * moves. This script runs inline, right after the grid, while the page parses. It sets the same
 * two scroll positions as the component does, before any frame is painted.
 *
 * It is a string, not a function turned into one: a bundler can wrap a function's body in
 * helpers that do not exist where the script runs inline. It changes no node. The component
 * removes it when it mounts and takes over the scroll.
 */
const SOURCE = `(function (script, from, start, length, date) {
	var grid = script.previousElementSibling;
	var body = grid && grid.querySelector('[data-scheduler-body]');
	if (!body) return;
	grid.scrollTop = ((from - start) / length) * body.offsetHeight;
	if (grid.scrollWidth <= grid.clientWidth) return;
	var column = body.querySelector('[data-scheduler-column][data-date="' + date + '"]');
	if (!column) return;
	var axis = body.querySelector('[data-scheduler-axis]');
	var inset = axis ? axis.offsetWidth : 0;
	var box = grid.getBoundingClientRect();
	var place = column.getBoundingClientRect();
	grid.scrollLeft +=
		getComputedStyle(grid).direction === 'rtl'
			? place.right - (box.right - inset)
			: place.left - (box.left + inset);
})(document.currentScript, `;

/**
 * The inline script for the time grid. The grid must be the element right before it.
 * @param from The first minute on the screen (`scrollTime`).
 * @param start The first minute of the day.
 * @param length The minutes of the day.
 * @param date The date that goes to the start of a grid that scrolls sideways.
 */
export function scrollScript(from: number, start: number, length: number, date: string): string {
	// `<` as `\u003c`: a date with `</script>` in it cannot end the script. A number that is not
	// finite becomes 0.
	const text = JSON.stringify(String(date)).replace(/</g, '\\u003c');
	const numbers = [from, start, length].map((value) => (Number.isFinite(value) ? value : 0));
	return `<script>${SOURCE}${numbers.join(',')},${text});</script>`;
}
