// Loaders of the two files that the owner of a project edits: budgets and accepted regressions.
// A mistake in them must be loud: a silently ignored entry would hide a regression or a limit.

import { existsSync, readFileSync } from 'node:fs';
import { isWeightGroup } from './gate.mjs';
import { isStable } from './semver.mjs';
import { sameLine } from './toolchain.mjs';

function read(file, fallback) {
	if (!existsSync(file)) return fallback;
	try {
		return JSON.parse(readFileSync(file, 'utf8'));
	} catch (error) {
		throw new Error(`${file}: ${error.message}`, { cause: error });
	}
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * `{ "<component>": <number> }`, plus an optional `$schema` and `$toolchain`, the line of the
 * toolchain that the numbers are of.
 */
export function parseBudgets(data, source = 'budgets') {
	if (!isRecord(data)) throw new Error(`${source}: must be an object`);
	const budgets = {};
	for (const [component, value] of Object.entries(data)) {
		if (component === '$schema' || component === '$toolchain') continue;
		if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
			throw new Error(`${source}: the budget of "${component}" must be a positive number`);
		}
		budgets[component] = value;
	}
	return budgets;
}

export const loadBudgets = (file) => parseBudgets(read(file, {}), file);

export function loadBudgetLine(file) {
	const line = read(file, {}).$toolchain;
	return typeof line === 'string' ? line : null;
}

/** `"2%"` as a fraction. */
export function parseSlack(text) {
	const match = /^(\d+(\.\d+)?)%$/.exec(text);
	if (!match) throw new Error(`the slack is a percent such as "2%", not "${text}"`);
	return Number(match[1]) / 100;
}

const byName = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Budgets from what was measured: `components` is that of a history or of a result. A budget is
 * the value plus `slack`. An existing budget can go down, and goes up only with `raise`: the
 * command that writes budgets must not be a way to accept a loss by accident. When the
 * toolchain of the values is not that of the budgets, all of them are set again.
 */
export function proposeBudgets({
	components,
	metrics,
	budgets = {},
	slack = 0.02,
	raise = false,
	line = null,
	budgetLine = null
}) {
	const metric = metrics.find((m) => m.budget);
	if (!metric) throw new Error('no metric takes budgets');
	if (Object.keys(budgets).length && !sameLine(budgetLine, line)) {
		const left = Object.keys(budgets).filter((name) => !components[name]?.values?.[metric.id]);
		if (left.length || !raise) {
			throw new Error(
				`the budgets are of ${budgetLine} and these values of ${line}: all are set again, from a run that measures each one, with --raise${left.length ? `. Not measured: ${left.join(', ')}` : ''}`
			);
		}
	}
	const next = { ...budgets };
	const changes = [];
	for (const [component, entry] of Object.entries(components).sort(byName)) {
		const stored = entry.values?.[metric.id];
		const value = typeof stored === 'number' ? stored : stored?.value;
		// A component that was not measured keeps the budget that it has.
		if (!(value > 0)) continue;
		// The small number keeps 1000 * 1.02 from becoming 1021.
		const proposed = Math.ceil(value * (1 + slack) - 1e-6);
		const current = budgets[component] ?? null;
		let status = 'new';
		if (current != null) {
			if (proposed === current) status = 'same';
			else if (proposed < current) status = 'lowered';
			else status = raise ? 'raised' : 'kept';
		}
		if (status !== 'kept') next[component] = proposed;
		const budget = next[component];
		changes.push({ component, value, current, proposed, budget, status, over: value > budget });
	}
	const sorted = Object.fromEntries(Object.entries(next).sort(byName));
	return { metric: metric.id, budgets: sorted, changes };
}

/** The text of a budgets file. */
export const serializeBudgets = (budgets, schema, line) => {
	const head = { ...(schema ? { $schema: schema } : {}), ...(line ? { $toolchain: line } : {}) };
	return `${JSON.stringify({ ...head, ...budgets }, null, '\t')}\n`;
};

const FIELDS = ['component', 'metric', 'version', 'upTo', 'reason', 'approvedBy'];

/**
 * `{ "accepted": [{ component, metric, version, upTo, reason, approvedBy }] }`. `metric` is the
 * id of a metric, or the name of a group of weights.
 */
export function parseAccepted(data, metrics = [], source = 'accepted') {
	if (!isRecord(data) || !Array.isArray(data.accepted)) {
		throw new Error(`${source}: must be an object with an "accepted" array`);
	}
	const known = new Map(metrics.map((m) => [m.id, m]));
	return data.accepted.map((entry, index) => {
		const where = `${source}: entry ${index + 1}`;
		if (!isRecord(entry)) throw new Error(`${where} must be an object`);
		for (const field of Object.keys(entry)) {
			if (!FIELDS.includes(field)) throw new Error(`${where} has an unknown field "${field}"`);
		}
		for (const field of FIELDS.filter((f) => f !== 'upTo')) {
			if (typeof entry[field] !== 'string' || !entry[field].trim()) {
				throw new Error(`${where} needs a non-empty "${field}"`);
			}
		}
		if (!isStable(entry.version)) throw new Error(`${where}: "version" must be x.y.z`);
		const percent = typeof entry.upTo === 'string' && /^\d+(\.\d+)?%$/.test(entry.upTo);
		const amount = typeof entry.upTo === 'number' && entry.upTo > 0;
		if (!percent && !amount) {
			throw new Error(`${where}: "upTo" must be a positive number or a percent such as "15%"`);
		}
		const metric = known.get(entry.metric);
		if (known.size && !metric && !isWeightGroup(metrics, entry.metric)) {
			throw new Error(
				`${where}: unknown metric "${entry.metric}" (a group can be named only when all its metrics are weights)`
			);
		}
		if (metric?.kind === 'timing' && !percent) {
			throw new Error(`${where}: a timing depends on the machine, so "upTo" must be a percent`);
		}
		return entry;
	});
}

export const loadAccepted = (file, metrics) =>
	parseAccepted(read(file, { accepted: [] }), metrics, file);
