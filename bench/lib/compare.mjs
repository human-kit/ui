// Turns the two sides of a session into judged cells of the gate.

import { confirmSuspect, judge } from '../core/index.mjs';
import { metrics } from '../metrics.mjs';

const firstOf = (group) => metrics.find((metric) => metric.group === group).id;

function sideOf(entry, metric) {
	const samples = entry.samples[metric];
	if (samples?.length) return { samples };
	return entry.values[metric] ?? null;
}

const cellsOfGroup = (name, group, base, head) => {
	// A component that the base does not have is new: only its budget applies.
	const had = base && !base.absent ? base : null;
	const cells = [];
	const error = head.errors[group];
	if (error) {
		cells.push({
			component: name,
			metric: firstOf(group),
			// Something that neither build can do is a problem of the demo, not a regression.
			status: had?.errors[group] ? 'warn' : 'broken',
			base: null,
			head: null,
			error: `${group}: ${error}`
		});
	}
	for (const metric of metrics.filter((item) => item.group === group)) {
		const after = sideOf(head, metric.id);
		const before = had ? sideOf(had, metric.id) : null;
		// What could not be measured is said once, above.
		if (after == null && (before == null || error)) continue;
		cells.push({ component: name, metric: metric.id, ...judge(metric, before, after) });
	}
	return cells;
};

export function buildCells(names, groups, base, head) {
	return names.flatMap((name) => {
		if (head[name].absent) {
			if (base[name].absent) return [];
			const metric = firstOf(groups[0]);
			return [
				{
					component: name,
					metric,
					status: 'missing',
					base: null,
					head: null,
					error: head[name].absent
				}
			];
		}
		const cells = groups.flatMap((group) => cellsOfGroup(name, group, base[name], head[name]));
		// A component that is not on the base at all is new. One that only lacks a part of what
		// its demo uses is not compared, and that must be visible.
		const { absent } = base[name];
		if (absent && !absent.startsWith('no export')) {
			const metric = firstOf(groups[0]);
			const error = `not compared: the base build has ${absent}`;
			cells.push({ component: name, metric, status: 'missing', base: null, head: null, error });
		}
		return cells;
	});
}

const groupOf = (cell) => cell.metric.split('.')[0];
// A leak is read once from the heap and the counters of the page: it is measured again too.
const doubtful = (cell) =>
	cell.status === 'suspect' || (cell.status === 'fail' && groupOf(cell) === 'leak');

/** The components and groups to measure a second time before they can fail. */
export function suspects(cells) {
	const found = new Map();
	for (const cell of cells.filter(doubtful)) {
		const group = groupOf(cell);
		if (!found.has(group)) found.set(group, new Set());
		found.get(group).add(cell.component);
	}
	return found;
}

/** Decides each doubtful cell with `second`, the cells of the second measurement. */
export function confirm(cells, second) {
	const again = new Map(second.map((cell) => [`${cell.component} ${cell.metric}`, cell]));
	return cells.map((cell) => {
		const rerun = again.get(`${cell.component} ${cell.metric}`);
		if (cell.status !== 'fail' || !doubtful(cell)) return confirmSuspect(cell, rerun);
		return rerun?.status === 'fail' ? rerun : { ...cell, status: 'warn' };
	});
}

/** The cells worth keeping: the ones that say something changed or could not be measured. */
export const notable = (cells) =>
	cells.filter((cell) => !['pass', 'new', 'info'].includes(cell.status));
