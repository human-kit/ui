// Heap, leaks, CPU and server render. Nothing here runs in parallel. The builds that are
// compared take turns inside each round, in an order that flips, so that a change in the load of
// the machine hits all of them.

import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { median } from '../core/index.mjs';
import { components, copiesOf } from '../components.mjs';
import { cpuTimes, memory, openPage, settle, since } from './browser.mjs';
import { measure, perform, reset } from './interact.mjs';
import { CACHE, clean } from './paths.mjs';

export const CALIBRATION = '_calibration';
const CALIBRATION_COPIES = 100;
const UPDATES = 4;
const IDLE_MS = 2000;
const THROTTLE = 4;
const LEAK_COPIES = 3;
const LEAK_WARMUP = 5;
const LEAK_CYCLES = 10;

const turns = (sides, round) => (round % 2 ? [...sides].reverse() : sides);

const push = (samples, metric, value) => {
	if (value != null && Number.isFinite(value)) (samples[metric] ??= []).push(value);
};

// `state` is shared by the rounds and the sides of one component.
async function mountRound(browser, app, name, groups, samples, state) {
	const { context, page, cdp, errors } = await openPage(browser, app);
	try {
		const empty = await memory(cdp);
		const before = await cpuTimes(cdp);
		const mountMs = await page.evaluate((n) => window.__bench.mount(n), copiesOf(name));
		const mounted = since(before, await cpuTimes(cdp));
		await settle(page);
		if (errors.length) throw new Error(errors[0]);
		if (groups.includes('ram')) push(samples, 'ram.heap', (await memory(cdp)).heap - empty.heap);
		if (!groups.includes('cpu')) return;
		push(samples, 'cpu.mount', mountMs);
		for (const key of ['script', 'layout', 'style']) {
			push(samples, `cpu.mount.${key}`, mounted[key]);
		}
		push(samples, 'cpu.update', await page.evaluate((n) => window.__bench.update(n), UPDATES));
		// Waiting is most of the time of a run. A component that does nothing in the first two
		// rounds of every side is not waited on again; one that does is measured in all of them.
		if (state.idle.length < 2 * state.sides || state.idle.some((ms) => ms >= 1)) {
			await settle(page, 300);
			const idle = await cpuTimes(cdp);
			await page.waitForTimeout(IDLE_MS);
			const busy = since(idle, await cpuTimes(cdp)).script;
			state.idle.push(busy);
			push(samples, 'cpu.idle', busy);
		}
		if (errors.length) throw new Error(errors[0]);
	} finally {
		await context.close();
	}
}

async function interactionRound(browser, app, name, samples) {
	const { interaction } = components[name];
	const { context, page, cdp, errors } = await openPage(browser, app);
	try {
		await page.evaluate(() => window.__bench.mount(1));
		await settle(page, 100);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
		const before = await cpuTimes(cdp);
		const cold = await measure(page, interaction);
		const spent = since(before, await cpuTimes(cdp));
		if (errors.length) throw new Error(errors[0]);
		if (cold == null) throw new Error('the interaction showed no result');
		push(samples, 'cpu.cold', cold);
		for (const key of ['script', 'layout', 'style']) push(samples, `cpu.cold.${key}`, spent[key]);
		if (interaction.reset) {
			await settle(page, 150);
			await reset(page, interaction);
			push(samples, 'cpu.warm', await measure(page, interaction));
		}
	} finally {
		await context.close();
	}
}

// Mount, use and unmount in a loop. What is still there at the end did not go with the component.
async function leakRun(browser, app, name) {
	const { interaction } = components[name];
	const { context, page, cdp, errors } = await openPage(browser, app);
	try {
		let interact = Boolean(interaction);
		const cycle = async () => {
			await page.evaluate((n) => window.__bench.mount(n), LEAK_COPIES);
			await settle(page, 30);
			if (interact) {
				try {
					for (const action of interaction.before ?? []) await perform(page, action);
					await perform(page, interaction);
					await settle(page, 60);
				} catch {
					// The cycle still counts: mount and unmount alone.
					interact = false;
				}
			}
			await page.evaluate(() => window.__bench.unmount());
			await settle(page, 60);
		};
		for (let i = 0; i < LEAK_WARMUP; i += 1) await cycle();
		const after = async () => {
			// Exit transitions and timers of the last cycle.
			await settle(page, 500);
			return memory(cdp);
		};
		const marks = [await after()];
		for (let batch = 0; batch < 2; batch += 1) {
			for (let i = 0; i < LEAK_CYCLES; i += 1) await cycle();
			marks.push(await after());
		}
		if (errors.length) throw new Error(errors[0]);
		// A leak grows in both batches. What grows once is a cache or compiled code.
		const grown = (key) => Math.min(marks[1][key] - marks[0][key], marks[2][key] - marks[1][key]);
		return {
			'leak.heap': grown('heap'),
			'leak.nodes': grown('nodes'),
			'leak.listeners': grown('listeners')
		};
	} finally {
		await context.close();
	}
}

async function calibrationRound(browser, app, samples) {
	const { context, page } = await openPage(browser, app);
	try {
		const mountMs = await page.evaluate((n) => window.__bench.mount(n), CALIBRATION_COPIES);
		const updateMs = await page.evaluate((n) => window.__bench.update(n), UPDATES);
		samples.push(mountMs + updateMs);
	} finally {
		await context.close();
	}
}

/**
 * `sides` are `{ key, builds: Map<name, harness build> }`. Returns, per component and side,
 * `{ samples, values, errors }`, and the calibration samples.
 */
export async function runtimeSession({ browser, sides, names, groups, rounds, calibration, log }) {
	const results = {};
	const calibrations = [];
	for (const name of names) {
		const present = sides.filter((side) => side.builds.has(name));
		const out = Object.fromEntries(
			present.map((side) => [side.key, { samples: {}, values: {}, errors: {} }])
		);
		results[name] = out;
		const state = { sides: present.length, idle: [] };
		// A step that failed is not tried again: the mount of a component is still measured when
		// its interaction is broken.
		const failed = new Set();
		const attempt = async (side, step, group, run) => {
			if (failed.has(`${side.key} ${step}`)) return;
			try {
				await run(side.builds.get(name), out[side.key]);
			} catch (error) {
				failed.add(`${side.key} ${step}`);
				out[side.key].errors[group] = clean(error);
			}
		};
		const started = Date.now();
		// Heap alone is near-deterministic and needs fewer rounds.
		const count = groups.includes('cpu')
			? rounds
			: groups.includes('ram')
				? Math.min(3, rounds)
				: 0;
		for (let round = 0; round < count; round += 1) {
			if (groups.includes('cpu')) await calibrationRound(browser, calibration, calibrations);
			for (const side of turns(present, round)) {
				await attempt(
					side,
					'mount',
					groups.includes('cpu') ? 'cpu' : 'ram',
					async (app, result) => {
						await mountRound(browser, app, name, groups, result.samples, state);
					}
				);
				if (groups.includes('cpu') && components[name].interaction) {
					await attempt(side, 'interaction', 'cpu', async (app, result) => {
						await interactionRound(browser, app, name, result.samples);
					});
				}
			}
		}
		if (groups.includes('leak')) {
			for (const side of present) {
				await attempt(side, 'leak', 'leak', async (app, result) => {
					Object.assign(result.values, await leakRun(browser, app, name));
				});
			}
		}
		log?.(`  ${name}: ${((Date.now() - started) / 1000).toFixed(1)} s`);
	}
	return { results, calibrations };
}

async function loadServer(build) {
	const dir = join(CACHE, 'ssr');
	mkdirSync(dir, { recursive: true });
	const hash = createHash('sha256').update(build.js).digest('hex').slice(0, 16);
	const file = join(dir, `${hash}.mjs`);
	writeFileSync(file, build.js);
	return (await import(pathToFileURL(file).href)).run;
}

const render = (run) => {
	const { body, head } = run();
	return Buffer.byteLength(head) + Buffer.byteLength(body);
};

// A sample is the mean of enough renders to take some milliseconds.
const sample = (run, times) => {
	const begin = performance.now();
	for (let i = 0; i < times; i += 1) render(run);
	return (performance.now() - begin) / times;
};

const timesFor = (run) => {
	const first = median([sample(run, 5), sample(run, 5), sample(run, 5)]);
	return Math.min(2000, Math.max(5, Math.ceil(20 / Math.max(first, 0.001))));
};

/** The server render of each side: `{ samples, values, errors }` like `runtimeSession`. */
export async function ssrSession({ sides, names, rounds, calibration }) {
	const results = {};
	const calibrations = [];
	const calibrate = await loadServer(calibration);
	const calibrationTimes = timesFor(calibrate);
	for (const name of names) {
		const present = sides.filter((side) => side.builds.has(name));
		const out = {};
		results[name] = out;
		const loaded = [];
		let times = null;
		for (const side of present) {
			out[side.key] = { samples: {}, values: {}, errors: {} };
			try {
				const run = await loadServer(side.builds.get(name));
				out[side.key].values['ssr.bytes'] = render(run);
				times ??= timesFor(run);
				loaded.push({ key: side.key, run });
			} catch (error) {
				out[side.key].errors.ssr = clean(error);
			}
		}
		if (!loaded.length) continue;
		for (let round = 0; round < rounds; round += 1) {
			calibrations.push(sample(calibrate, calibrationTimes));
			for (const { key, run } of turns(loaded, round)) {
				push(out[key].samples, 'ssr.time', sample(run, times));
			}
		}
	}
	return { results, calibrations };
}
