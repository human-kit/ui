// Whether a version can be published, from its history file. Needs no installed package.

import { assess } from '../core/index.mjs';

/**
 * Returns `{ ok, reasons, verdict }`. `history` is the file of the version, or null.
 * The verdict is judged again against the current budgets and accepted regressions.
 */
export function releaseCheck({ history, version, sourceTree, metrics, budgets, accepted }) {
	if (!history) {
		return { ok: false, reasons: [`bench/history/${version}.json does not exist`], verdict: null };
	}
	const stored = history.verdict;
	if (!stored || stored.fromHistory) {
		return {
			ok: false,
			reasons: ['the history file has no verdict from a comparison with the previous version'],
			verdict: null
		};
	}
	const reasons = [];
	if (history.version !== version) reasons.push(`the history file is of ${history.version}`);
	if (stored.complete !== true) reasons.push('the benchmark run was not complete');
	if (sourceTree && stored.sourceTree !== sourceTree) {
		reasons.push('the source of the package changed after the benchmark ran');
	}

	// Budgets apply to every stored value, not only to the values that changed.
	const budgeted = metrics.filter((metric) => metric.budget);
	const measured = Object.entries(history.components).flatMap(([component, entry]) =>
		budgeted.flatMap((metric) => {
			const head = entry.values?.[metric.id];
			return head == null ? [] : [{ component, metric: metric.id, head, status: 'info' }];
		})
	);
	const verdict = assess({
		cells: stored.cells.filter((cell) => cell.status !== 'over-budget'),
		metrics,
		accepted,
		version
	});
	const over = assess({ cells: measured, metrics, budgets, version }).failures;
	verdict.failures.push(...over);
	if (verdict.failures.length) {
		verdict.status = 'fail';
		reasons.push(`${verdict.failures.length} regression(s) that are not accepted`);
	}
	return {
		ok: reasons.length === 0,
		reasons,
		verdict: { ...verdict, version, against: stored.against }
	};
}
