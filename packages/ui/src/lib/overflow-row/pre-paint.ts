/**
 * The layout of a server-rendered row before the first paint.
 *
 * Hydration runs after the browser has painted the server's HTML, so a row measured in an
 * effect first shows every item, cut at the edge, and only then folds them into the chip. This
 * script runs inline, right after the row, while the page parses: it measures the server's
 * mirror and writes the result as inline `display` values, before any frame is painted.
 *
 * It is a string, not a function turned into one: a bundler can wrap a function's body in
 * helpers (coverage counters, `__name`) that do not exist where the script runs inline.
 *
 * The shape it reads, all from the server's markup:
 * - the row, then the mirror's zero-size wrapper, then this script;
 * - the row's first children are the items, one element each, as the mirror assumes too;
 * - the row's `[data-overflow-preview]` spans hold the chip for one hidden count each, 1 to n.
 *
 * It only sets inline styles and `data-measured`, never adds or removes a node, so hydration
 * finds the server's markup intact. The component calls `release` once it measures on its own:
 * that gives the items their own `display` back and stops the observer.
 *
 * A ResizeObserver does the measuring: its callbacks run after layout and before paint, also
 * for the first frame, so a width that is only final once more of the page has parsed (a table
 * column, a flex line) is measured again before it shows.
 */
const SOURCE = `(function (script, reserve) {
	var api = window.__humanKitOverflowRow;
	if (!api) {
		var rows = new Map();
		var watched = new Map();
		var px = function (value) {
			return parseFloat(value) || 0;
		};
		// The same calculation as the component's, so both land on the same count.
		var measure = function (row, state) {
			var parent = row.parentElement;
			var kids = state.mirror.children;
			var n = kids.length - 1;
			if (!parent || n < 1) return -1;
			var styles = getComputedStyle(parent);
			var available =
				parent.clientWidth -
				px(styles.paddingLeft) -
				px(styles.paddingRight) -
				(state.reserve > 0 ? px(styles.columnGap || styles.gap) + state.reserve : 0);
			if (available <= 0) return -1;
			var gap = px(getComputedStyle(state.mirror).columnGap);
			var widths = [];
			var total = gap * (n - 1);
			for (var i = 0; i < n; i++) {
				widths.push(kids[i].getBoundingClientRect().width);
				total += widths[i];
			}
			if (total <= available) return n;
			var usable = available - kids[n].getBoundingClientRect().width - gap;
			var used = 0;
			var count = 0;
			for (var j = 0; j < n; j++) {
				var next = used + widths[j] + (count > 0 ? gap : 0);
				if (next > usable) break;
				used = next;
				count++;
			}
			return count;
		};
		var show = function (row, state, visible) {
			if (visible < 0) return;
			var previews = row.querySelectorAll(':scope > [data-overflow-preview]');
			var n = previews.length;
			for (var i = 0; i < n; i++) {
				var item = row.children[i];
				var hide = i >= visible;
				if (hide && !state.hidden.has(item)) {
					state.hidden.set(item, item.style.display);
					item.style.display = 'none';
				} else if (!hide && state.hidden.has(item)) {
					item.style.display = state.hidden.get(item);
					state.hidden.delete(item);
				}
				// display: contents makes the chip itself the flex item, as the component draws it.
				previews[i].style.display = i === n - visible - 1 ? 'contents' : 'none';
			}
			row.setAttribute('data-measured', '');
		};
		// Every row first, then every write: a write between two reads would force a layout each.
		var observer = new ResizeObserver(function (entries) {
			var due = new Set();
			entries.forEach(function (entry) {
				(watched.get(entry.target) || []).forEach(function (row) {
					due.add(row);
				});
			});
			var plans = [];
			due.forEach(function (row) {
				var state = rows.get(row);
				if (state) plans.push([row, state, measure(row, state)]);
			});
			plans.forEach(function (plan) {
				show(plan[0], plan[1], plan[2]);
			});
		});
		var watch = function (target, row) {
			var list = watched.get(target);
			if (!list) watched.set(target, (list = []));
			list.push(row);
			observer.observe(target);
		};
		var unwatch = function (target, row) {
			var list = (watched.get(target) || []).filter(function (other) {
				return other !== row;
			});
			if (list.length) watched.set(target, list);
			else {
				watched.delete(target);
				observer.unobserve(target);
			}
		};
		api = window.__humanKitOverflowRow = {
			add: function (row, mirror, reserve) {
				if (!row || !mirror || !row.parentElement) return;
				rows.set(row, { mirror: mirror, reserve: reserve, hidden: new Map() });
				watch(row.parentElement, row);
				watch(mirror, row);
			},
			release: function (row) {
				var state = rows.get(row);
				if (!state) return;
				rows.delete(row);
				state.hidden.forEach(function (display, item) {
					item.style.display = display;
				});
				if (row.parentElement) unwatch(row.parentElement, row);
				unwatch(state.mirror, row);
			}
		};
	}
	var wrapper = script.previousElementSibling;
	api.add(wrapper && wrapper.previousElementSibling, wrapper && wrapper.firstElementChild, reserve);
})`;

// Every row of a page carries a copy: without comments and indents it is a third of the size.
const INLINE = SOURCE.replace(/^\s*\/\/.*$/gm, '').replace(/\s*\n\s*/g, ' ');

/** The inline script for one row: it acts on the two elements just before it. */
export const prePaintScript = (reserve: number) =>
	`<script>${INLINE}(document.currentScript,${Number(reserve) || 0})</script>`;

type PrePaint = { release(row: HTMLElement): void };

/** Hands the row back to the component: restores what the script hid, and stops observing it. */
export function releasePrePaint(row: HTMLElement) {
	(window as Window & { __humanKitOverflowRow?: PrePaint }).__humanKitOverflowRow?.release(row);
}
