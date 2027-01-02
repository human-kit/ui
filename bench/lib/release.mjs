// Whether a version can be published, from its history file. Needs no installed package.

import { assess } from '../core/index.mjs';

/**
 * The verdict of what a history file holds: `cells` are only the values that changed, and a
 * budget applies to every value of `components`.
 */
export function judgeStored({
	components,
	cells,
	metrics,
	budgets,
	budgetLine,
	toolchain,
	accepted,
	version
}) {
	const verdict = assess({
		cells: cells.filter((cell) => cell.status !== 'over-budget'),
		metrics,
		accepted,
		version
	});
	const measured = Object.entries(components).flatMap(([component, entry]) =>
		metrics
			.filter((metric) => metric.budget)
			.flatMap((metric) => {
				const head = entry.values?.[metric.id];
				return head == null ? [] : [{ component, metric: metric.id, head, status: 'info' }];
			})
	);
	const limited = assess({ cells: measured, metrics, budgets, budgetLine, toolchain, version });
	verdict.failures.push(...limited.failures);
	if (verdict.failures.length) verdict.status = 'fail';
	return verdict;
}

/**
 * Returns `{ ok, reasons, verdict }`. `history` is the file of the version, or null.
 * The verdict is judged again against the current budgets and accepted regressions.
 */
export function releaseCheck({
	history,
	version,
	sourceTree,
	metrics,
	budgets,
	budgetLine,
	accepted
}) {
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

	const verdict = judgeStored({
		components: history.components,
		cells: stored.cells,
		metrics,
		budgets,
		budgetLine,
		toolchain: history.toolchain,
		accepted,
		version
	});
	const stale = verdict.failures.filter((cell) => cell.status === 'stale-budgets').length;
	if (stale) reasons.push('the budgets are of another toolchain');
	if (verdict.failures.length > stale) {
		reasons.push(`${verdict.failures.length - stale} regression(s) that are not accepted`);
	}
	return {
		ok: reasons.length === 0,
		reasons,
		verdict: { ...verdict, version, against: stored.against }
	};
}
