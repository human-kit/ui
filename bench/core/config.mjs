// Loaders of the two files that the owner of a project edits: budgets and accepted regressions.
// A mistake in them must be loud: a silently ignored entry would hide a regression or a limit.

import { existsSync, readFileSync } from 'node:fs';
import { isStable } from './semver.mjs';

function read(file, fallback) {
	if (!existsSync(file)) return fallback;
	try {
		return JSON.parse(readFileSync(file, 'utf8'));
	} catch (error) {
		throw new Error(`${file}: ${error.message}`, { cause: error });
	}
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** `{ "<component>": <number> }`, plus an optional `$schema`. */
export function parseBudgets(data, source = 'budgets') {
	if (!isRecord(data)) throw new Error(`${source}: must be an object`);
	const budgets = {};
	for (const [component, value] of Object.entries(data)) {
		if (component === '$schema') continue;
		if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
			throw new Error(`${source}: the budget of "${component}" must be a positive number`);
		}
		budgets[component] = value;
	}
	return budgets;
}

export const loadBudgets = (file) => parseBudgets(read(file, {}), file);

const FIELDS = ['component', 'metric', 'version', 'upTo', 'reason', 'approvedBy'];

/** `{ "accepted": [{ component, metric, version, upTo, reason, approvedBy }] }`. */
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
		if (known.size && !metric) throw new Error(`${where}: unknown metric "${entry.metric}"`);
		if (metric?.kind === 'timing' && !percent) {
			throw new Error(`${where}: a timing depends on the machine, so "upTo" must be a percent`);
		}
		return entry;
	});
}

export const loadAccepted = (file, metrics) =>
	parseAccepted(read(file, { accepted: [] }), metrics, file);
