// node device/run.mjs <ios|android|macos> <scenario file>
//
// Runs a scenario file on a simulator, an emulator or a Mac that is already started. The file has a
// default export: { variants?: [{ name, url }], url?, scenarios: [{ name, skip?, only?, run(d, snap) }],
// open?(d, scenario), state?(state), brief?(step), same?(step) }. See `scenarios/docs.mjs`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { startHost, wait } from './host.mjs';

const [platform, file] = process.argv.slice(2);
const suite = (await import(pathToFileURL(resolve(file)))).default;
const { connect } = await import(`./platforms/${platform}.mjs`);
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const wanted = (process.env.VARIANTS || '').split(',').filter(Boolean);
const variants = suite.variants ?? [{ name: 'page', url: suite.url }];
const order = wanted.length ? wanted.map((name) => variants.find((v) => v.name === name)) : variants;

mkdirSync('out', { recursive: true });
const host = await startHost(process.env.SITE || 'site');
const d = await connect(host);

/** The parts that all the platforms share. A place is a selector, or [x, y] in the page. */
Object.assign(d, {
	host,
	wait,
	platform,
	/** Runs JavaScript in the page and gives the result. */
	eval: (code) => host.command('eval', { code }),
	async rect(selector, options) {
		for (let i = 0; i < 20; i++) {
			const rect = await host.command('rect', { selector, ...options });
			if (rect) return rect;
			await wait(200);
		}
		throw new Error(`no element ${selector}`);
	},
	/** The middle of an element, or a part of it: `at` is [0..1, 0..1]. */
	async place(place, [fx, fy] = [0.5, 0.5]) {
		if (Array.isArray(place)) return place;
		const [x, y, w, h] = await d.rect(place);
		return [x + w * fx, y + h * fy];
	},
	/** The place on the screen of a place in the page. */
	screen([x, y]) {
		const top = host.state.viewport.visual[2] ?? 0;
		return [x * d.scale + d.origin[0], (y - top) * d.scale + d.origin[1]];
	},
	/** Learns where the page is on the screen. A layer takes the touch, so the page does not get it. */
	async calibrate() {
		for (let i = 0; i < 4; i++) {
			await host.command('clearLog');
			await host.command('calibrate');
			const { visual } = host.state.viewport;
			const at = [visual[0] / 2, visual[2] + visual[1] / 3];
			await d.touch(d.screen(at));
			await wait(400);
			const down = host.state.log.find((l) => l.startsWith('pointerdown'))?.match(/-?\d+/g).map(Number);
			if (!down) { await wait(600); continue; }
			const error = [down[0] - at[0], down[1] - at[1]];
			d.origin = [d.origin[0] - error[0] * d.scale, d.origin[1] - error[1] * d.scale];
			await wait(100);
			if (Math.abs(error[0]) < 2 && Math.abs(error[1]) < 2) return void (await host.command('clearLog'));
		}
		console.log('calibration failed', d.origin);
	},
	async tap(place, at) { await d.touch(d.screen(await d.place(place, at))); await wait(350); },
	async doubleTap(place, at) { await d.touch(d.screen(await d.place(place, at)), { count: 2 }); await wait(500); },
	async longPress(place, ms = 900, at) { await d.touch(d.screen(await d.place(place, at)), { ms }); await wait(500); },
	/** A drag by [dx, dy] in the page. `hold` is the time before the finger moves, and `ms` the time of the move. */
	async drag(place, [dx, dy], { ms = 300, hold = 0, at } = {}) {
		const from = await d.place(place, at);
		await d.move(d.screen(from), d.screen([from[0] + dx, from[1] + dy]), { ms, hold });
		await wait(400);
	}
});
await suite.setup?.(d);

const results = [];
for (const [index, variant] of order.entries()) {
	const run = order.length > 1 ? `${variant.name}-${index + 1}` : variant.name;
	mkdirSync(`out/${run}`, { recursive: true });
	let url = null;
	await suite.start?.(d, variant);
	for (const scenario of suite.scenarios) {
		if (only && !only.test(scenario.name)) continue;
		if (scenario.skip?.includes(platform) || (scenario.only && !scenario.only.includes(platform))) continue;
		const slug = scenario.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
		const steps = [];
		let error = null;
		const started = Date.now();
		const snap = async (label, extra) => {
			const s = await host.settle(d.quiet);
			const shot = `${run}/${slug}-${steps.length + 1}.png`;
			await d.shot(`out/${shot}`);
			steps.push({ label, shot, ...(extra !== undefined && { extra }), page: s.page, errors: s.errors, log: s.log, timing: s.timing, viewport: s.viewport });
			await host.command('clearLog');
		};
		try {
			const next = scenario.url ?? variant.url;
			if (next !== url || scenario.fresh) {
				host.start(run);
				// A browser that just started can lose the first address.
				for (let i = 0; ; i++) {
					await d.open(`http://127.0.0.1:${host.port}${next}`, !url && !i);
					try { await host.until(() => true, i ? 90000 : 40000, `page ${next}`); break; } catch (e) { if (i) throw e; }
				}
				await d.opened?.();
				await wait(800);
				url = next;
			}
			await d.startVideo(`out/${run}/${slug}`);
			await suite.open?.(d, scenario);
			await d.calibrate();
			await scenario.run(d, snap);
		} catch (e) {
			error = String(e?.stack ?? e).slice(0, 600);
			url = null; // the page can be dead: the next scenario opens it again
			try { await snap('error'); } catch { try { await d.shot(`out/${run}/${slug}-error.png`); } catch {} }
		}
		try { await suite.close?.(d, scenario); await d.stopVideo(); } catch (e) { console.log('after', String(e).slice(0, 200)); }
		results.push({ run, variant: variant.name, scenario: scenario.name, steps, error });
		console.log(`${run} | ${scenario.name} | ${Math.round((Date.now() - started) / 1000)} s${error ? ` | ERROR ${error}` : ''}`);
		for (const step of steps) console.log(`    ${step.label}: ${suite.brief?.(step) ?? JSON.stringify(step.extra ?? null)}${step.errors.length ? ` ERRORS ${JSON.stringify(step.errors)}` : ''}`);
		writeFileSync('out/results.json', JSON.stringify(results));
	}
}

if (order.length > 1) {
	console.log('\n==== COMPARISON ====');
	const key = (step) => JSON.stringify(step && [suite.same?.(step) ?? step.extra, step.errors]);
	for (const name of new Set(results.map((r) => r.scenario))) {
		const all = results.filter((r) => r.scenario === name);
		const rows = [];
		for (let i = 0; i < Math.max(...all.map((r) => r.steps.length)); i++)
			if (new Set(all.map((r) => key(r.steps[i]))).size > 1)
				for (const r of all) rows.push(`   ${i + 1} ${all[0].steps[i]?.label} | ${r.run}: ${r.steps[i] ? (suite.brief?.(r.steps[i]) ?? '') : 'no step'}`);
		const failed = all.filter((r) => r.error).map((r) => r.run);
		console.log(`${rows.length ? 'DIFFERENT' : 'same     '} | ${name}${failed.length ? ` | errors in ${failed}` : ''}`);
		for (const row of rows) console.log(row);
	}
}
process.exit(0);
