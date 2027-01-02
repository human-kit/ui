// One session: the chosen metric groups of the chosen components, for one or two subjects.
// With two subjects, everything that is timed alternates between them in the same browser.

import { median } from '../core/index.mjs';
import { metrics } from '../metrics.mjs';
import { findAbsent } from './availability.mjs';
import { launch } from './browser.mjs';
import { measureStatic } from './measure-static.mjs';
import { CALIBRATION, runtimeSession, ssrSession } from './measure-timing.mjs';
import { clean } from './paths.mjs';
import { createPool } from './pool.mjs';
import { createReuse } from './reuse.mjs';

const RUNTIME = ['ram', 'leak', 'cpu'];

/** Runs `task` over `items`, `size` at a time. */
async function parallel(items, size, task) {
	const queue = [...items];
	const worker = async () => {
		while (queue.length) await task(queue.shift());
	};
	await Promise.all(Array.from({ length: size }, worker));
}

const entryOf = () => ({ values: {}, samples: {}, errors: {} });

function absorb(entry, result) {
	Object.assign(entry.values, result.values);
	Object.assign(entry.errors, result.errors);
	for (const [metric, samples] of Object.entries(result.samples ?? {})) {
		(entry.samples[metric] ??= []).push(...samples);
	}
}

export function createSession({ jobs, log = () => {} }) {
	const pool = createPool(jobs);
	const stubs = new Map();
	const doms = new Map();
	const builds = new Map();
	const reuse = createReuse();
	let browser = null;

	const build = (subject, demo, mode) => {
		const key = `${subject?.dir}|${demo}|${mode}`;
		if (!builds.has(key)) builds.set(key, pool.run({ subject, demo, mode }));
		return builds.get(key);
	};

	/**
	 * `sides` are `{ key, subject }`. Returns `{ entries: { [key]: { [name]: entry } },
	 * calibration, browser }`, where an entry is `{ absent }` or `{ values, samples, errors }`.
	 */
	async function measure({ sides, names, groups, rounds = 7 }) {
		const entries = {};
		for (const { key, subject } of sides) {
			const absent = findAbsent(subject, names);
			entries[key] = Object.fromEntries(
				names.map((name) => [name, absent.has(name) ? { absent: absent.get(name) } : entryOf()])
			);
		}
		const present = (key, name) => !entries[key][name].absent;

		const deterministic = groups.filter((group) => group === 'weight' || group === 'dom');
		if (deterministic.length) {
			browser ??= await launch();
			let done = 0;
			// The sides of one component one after the other: the second can reuse the first.
			await parallel(names, jobs, async (name) => {
				for (const { key, subject } of sides.filter((side) => present(side.key, name))) {
					absorb(
						entries[key][name],
						await measureStatic({
							pool,
							browser,
							subject,
							name,
							groups: deterministic,
							stubs,
							doms,
							reuse
						})
					);
				}
				done += 1;
				if (done % 25 === 0 || done === names.length) {
					log(`  weight/dom ${done}/${names.length} components`);
				}
			});
		}

		const calibration = {};
		const runtime = groups.filter((group) => RUNTIME.includes(group));
		const ssr = groups.includes('ssr');
		if (!runtime.length && !ssr) return { entries, calibration };

		// All the builds first: nothing compiles while something is timed.
		const buildSides = async (mode, failed) => {
			const out = [];
			for (const { key, subject } of sides) {
				const map = new Map();
				await Promise.all(
					names
						.filter((name) => present(key, name))
						.map(async (name) => {
							try {
								map.set(name, await build(subject, name, mode));
							} catch (error) {
								for (const group of failed)
									entries[key][name].errors[group] = `build: ${clean(error)}`;
							}
						})
				);
				out.push({ key, builds: map });
			}
			return out;
		};

		if (runtime.length) {
			const harness = await buildSides('harness', runtime);
			const reference = await build(null, CALIBRATION, 'harness');
			// A browser of its own: the timing flags are not the ones of the counts.
			const timed = await launch({ timing: true });
			try {
				const { results, calibrations } = await runtimeSession({
					browser: timed,
					sides: harness,
					names,
					groups: runtime,
					rounds,
					calibration: reference,
					log
				});
				for (const [name, bySide] of Object.entries(results)) {
					for (const [key, result] of Object.entries(bySide)) absorb(entries[key][name], result);
				}
				if (calibrations.length) calibration.browser = median(calibrations);
			} finally {
				await timed.close();
			}
		}

		if (ssr) {
			const server = await buildSides('server', ['ssr']);
			const { results, calibrations } = await ssrSession({
				sides: server,
				names,
				rounds,
				calibration: await build(null, CALIBRATION, 'server')
			});
			for (const [name, bySide] of Object.entries(results)) {
				for (const [key, result] of Object.entries(bySide)) absorb(entries[key][name], result);
			}
			if (calibrations.length) calibration.ssr = median(calibrations);
		}
		return { entries, calibration };
	}

	async function close() {
		pool.close();
		await browser?.close();
	}

	return { measure, close };
}

const round = (value, digits = 3) => Number(value.toFixed(digits));

/** What the history keeps of one entry: medians, and timings also divided by the calibration. */
export function historyEntry(entry, calibration) {
	if (entry.absent) return { absent: entry.absent };
	const values = {};
	for (const metric of metrics) {
		const samples = entry.samples[metric.id];
		const value = samples?.length ? median(samples) : entry.values[metric.id];
		if (value == null) continue;
		if (metric.kind !== 'timing') {
			values[metric.id] = Math.round(value);
			continue;
		}
		const reference = calibration[metric.group === 'ssr' ? 'ssr' : 'browser'];
		values[metric.id] = {
			value: round(value),
			...(reference ? { relative: round(value / reference, 4) } : {})
		};
	}
	return {
		values,
		...(Object.keys(entry.errors).length ? { errors: entry.errors } : {})
	};
}
