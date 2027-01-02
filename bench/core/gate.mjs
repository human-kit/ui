// The rules that say whether a build is worse than another one. Pure functions: they take
// values and return verdicts, and they know nothing about what was measured or how.
//
// A metric is described by the caller:
//   { id, kind, unit, label, group, floor?, noise?, gate?, budget? }
// `kind` selects the rule. `gate: false` makes a metric informative only. `budget: true` marks
// the metric that the per-component budgets apply to.

import { mannWhitney, median } from './stats.mjs';
import { sameLine, toolchainLine } from './toolchain.mjs';

export const DEFAULT_RULES = {
	// Deterministic bytes: worse by more than 2 % and by more than 0.1 kB.
	weight: { relative: 0.02, absolute: 100 },
	// Near-deterministic. The absolute floor keeps a tiny component from failing on noise.
	heap: { relative: 0.05, absolute: 64 * 1024 },
	// Exact counts: any increase.
	count: { relative: 0, absolute: 0 },
	// Bytes of generated output.
	output: { relative: 0.05, absolute: 0 },
	// What stays after the component is gone: any growth above the noise of the metric.
	leak: { relative: 0, absolute: 0 },
	// Noisy: the median, an absolute floor and a significance test must all agree.
	timing: { relative: 0.1, absolute: 1, p: 0.01 }
};

/** Verdicts that stop a release. */
export const FAILING = new Set(['fail', 'over-budget', 'broken']);

const EPSILON = 1e-9;

export function valueOf(side) {
	if (side == null) return null;
	if (typeof side === 'number') return side;
	if (side.samples?.length) return median(side.samples);
	return side.value ?? null;
}

const ratioOf = (base, head) => {
	if (Math.abs(base) < EPSILON) return Math.abs(head) < EPSILON ? 0 : Infinity;
	return (head - base) / Math.abs(base);
};

/**
 * Compares one metric of one component. `base` and `head` are numbers, `{ value }` or
 * `{ samples }`; null means the side does not have the component.
 *
 * Timing cells come back as `suspect`, not `fail`: measure them again and call
 * `confirmSuspect`.
 */
export function judge(metric, base, head, rules = DEFAULT_RULES) {
	const rule = rules[metric.kind];
	if (!rule) throw new Error(`no rule for the metric kind "${metric.kind}" (${metric.id})`);
	const baseValue = valueOf(base);
	const headValue = valueOf(head);
	if (headValue == null) return { status: 'missing', base: baseValue, head: null };
	if (baseValue == null) return { status: 'new', base: null, head: headValue };

	const delta = headValue - baseValue;
	const ratio = ratioOf(baseValue, headValue);
	const result = { status: 'pass', base: baseValue, head: headValue, delta, ratio };
	const absolute = metric.kind === 'leak' ? (metric.noise ?? rule.absolute) : rule.absolute;
	const floor = metric.kind === 'timing' ? (metric.floor ?? rule.absolute) : absolute;

	// A leak has no meaningful relative size: its base is about zero.
	const beyond = (d, r) => d > floor + EPSILON && (metric.kind === 'leak' || r > rule.relative);
	const worse = beyond(delta, ratio);

	if (metric.gate === false) return { ...result, status: 'info' };

	if (metric.kind === 'timing') {
		result.p = mannWhitney(base.samples ?? [baseValue], head.samples ?? [headValue]).p;
		if (worse) result.status = result.p < rule.p ? 'suspect' : 'warn';
		else if (delta < -floor && ratio < -rule.relative && result.p < rule.p) {
			result.status = 'improved';
		}
		return result;
	}

	if (worse) result.status = 'fail';
	else if (beyond(-delta, -ratio)) result.status = 'improved';
	return result;
}

/** A suspect fails only if a second measurement of that cell alone says the same. */
export function confirmSuspect(first, second) {
	if (first.status !== 'suspect') return first;
	const confirmed = second?.status === 'suspect';
	return {
		...(confirmed ? second : first),
		status: confirmed ? 'fail' : 'warn',
		first: { base: first.base, head: first.head, p: first.p },
		rerun: second ? { base: second.base, head: second.head, p: second.p } : null
	};
}

/**
 * Whether an entry can name `group` in place of a metric: only a group made of weights. One loss
 * moves all of them, and they have one unit. In another group, one number would mean bytes for
 * one metric and a count for the next.
 */
export function isWeightGroup(metrics, group) {
	const members = metrics.filter((m) => m.group === group);
	return members.length > 0 && members.every((m) => m.kind === 'weight');
}

const names = (entry, cell, metrics) =>
	entry.metric === cell.metric ||
	(isWeightGroup(metrics, entry.metric) &&
		metrics.some((m) => m.id === cell.metric && m.group === entry.metric));

/**
 * The accepted entry that covers a failed cell, or null. An entry covers one version. One that
 * names a group applies its `upTo` to each metric of the group on its own.
 */
export function acceptedFor(cell, accepted, version, metrics = []) {
	return (
		accepted.find((entry) => {
			if (entry.component !== cell.component || !names(entry, cell, metrics)) return false;
			if (entry.version !== version || cell.base == null) return false;
			const delta = cell.head - cell.base;
			if (typeof entry.upTo === 'number') return delta <= entry.upTo + EPSILON;
			const limit = Number.parseFloat(entry.upTo) / 100;
			return ratioOf(cell.base, cell.head) <= limit + EPSILON;
		}) ?? null
	);
}

/** Cells over the budget of their component. Budgets are plain numbers, one per component. */
export function overBudget(cells, metrics, budgets) {
	const budgeted = new Set(metrics.filter((m) => m.budget).map((m) => m.id));
	return cells
		.filter((c) => budgeted.has(c.metric) && c.head != null && budgets[c.component] != null)
		.filter((c) => c.head > budgets[c.component])
		.map((c) => ({ ...c, status: 'over-budget', budget: budgets[c.component] }));
}

// A budget is a number of bytes of one toolchain. On another one it says nothing, and the run
// fails until the owner sets the budgets again: to skip them would remove the limit in silence.
function budgetFailures(cells, metrics, budgets, budgetLine, toolchain, breaking) {
	const line = toolchainLine(toolchain, breaking);
	if (!Object.keys(budgets).length || sameLine(budgetLine, line)) {
		return overBudget(cells, metrics, budgets);
	}
	const metric = metrics.find((m) => m.budget)?.id;
	return [{ component: 'budgets', metric, status: 'stale-budgets', budgetLine, line }];
}

/**
 * The verdict of a run. `cells` are judged cells ({ component, metric, status, base, head }).
 * Accepted regressions turn into `accepted`; a budget is not something to accept here, the
 * owner raises the budget.
 */
export function assess({
	cells,
	metrics,
	budgets = {},
	accepted = [],
	version,
	toolchain,
	budgetLine,
	breaking
}) {
	const failures = [];
	const warnings = [];
	const covered = [];
	const improved = [];
	// A stored cell can be `accepted` already: it is judged again against the current file.
	for (const original of cells) {
		const cell = original.status === 'accepted' ? { ...original, status: 'fail' } : original;
		if (cell.status === 'over-budget') continue;
		if (cell.status === 'broken') failures.push(cell);
		else if (cell.status === 'fail') {
			const entry = acceptedFor(cell, accepted, version, metrics);
			if (entry) {
				const { reason, approvedBy, upTo } = entry;
				covered.push({ ...cell, status: 'accepted', reason, approvedBy, upTo });
			} else failures.push(cell);
		} else if (cell.status === 'warn' || cell.status === 'missing') warnings.push(cell);
		else if (cell.status === 'improved') improved.push(cell);
	}
	failures.push(...budgetFailures(cells, metrics, budgets, budgetLine, toolchain, breaking));
	return {
		status: failures.length ? 'fail' : 'pass',
		failures,
		warnings,
		accepted: covered,
		improved
	};
}
