import { mkdirSync, writeFileSync } from 'node:fs';
import { startHost, wait } from './host.mjs';
import { scenarios } from './scenarios.mjs';

/** Runs all the scenarios with each editor and writes the states, the screenshots and a report. */
export async function runAll(platform, makeAdapter) {
	const host = await startHost('site');
	const k = await makeAdapter(host);
	const order = (process.env.ENGINES || 'old,new,old,new').split(',');
	const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
	const results = [];
	// The parts that all the platforms share.
	Object.assign(k, {
		wait,
		async point(text, offset) {
			for (const t of text.split('|')) { const at = await host.command('point', { text: t, offset }); if (at) return at; }
			throw new Error(`no text ${text}`);
		},
		async caret(text, offset) {
			if (!host.state.focused) await k.focusEnd();
			for (const t of text.split('|')) if (await host.command('caret', { text: t, offset })) return void (await wait(300));
			throw new Error(`no text ${text}`);
		},
		async tapText(text, offset) { await k.tapPage(...(await k.point(text, offset))); await wait(400); await k.keyboardShown?.(); },
		// A tap in the empty area of the editor puts the caret at the end.
		async focusEnd() {
			const [x, y, w, h] = host.state.targets.content;
			await k.tapPage(x + w - 30, y + h - 14);
			await host.until((s) => s.focused, 8000, 'focus');
			await k.keyboardShown?.();
			await wait(300);
		},
		async tapTarget(name) {
			await host.until((s) => s.targets[name], 5000, `target ${name}`);
			const [x, y, w, h] = host.state.targets[name];
			await k.tapPage(x + w / 2, y + h / 2);
			await wait(350);
		}
	});
	for (const [index, engine] of order.entries()) {
		const run = `${engine}-${index + 1}`;
		mkdirSync(`out/${run}`, { recursive: true });
		host.forget(run);
		await k.open(`http://127.0.0.1:${host.port}/${engine}/index.html?run=${run}`, engine);
		await host.until((s) => s.engine === engine, 90000, 'page');
		await k.ready?.();
		for (const scenario of scenarios) {
			if (only && !only.test(scenario.name)) continue;
			if (scenario.skip?.includes(platform) || (scenario.only && !scenario.only.includes(platform))) continue;
			const slug = scenario.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
			const steps = [];
			let error = null;
			const started = Date.now();
			const snap = async (label) => {
				const s = await host.settle(k.quiet ?? 500);
				const shot = `${run}/${slug}-${steps.length + 1}.png`;
				await k.shot(`out/${shot}`);
				steps.push({ label, shot, doc: s.doc, selection: s.selection, text: s.text, html: s.html, dom: s.dom, focused: s.focused, sent: s.sent, errors: s.errors, log: s.log, viewport: s.viewport });
				await host.command('clearLog');
			};
			try {
				await k.before?.(slug, run);
				await host.command('mount', { name: scenario.name, value: scenario.value, submitOn: scenario.submitOn });
				await wait(500);
				await scenario.run(k, snap);
			} catch (e) {
				error = String(e?.stack ?? e).slice(0, 600);
				try { await snap('error'); } catch {}
			}
			try { await k.after?.(slug, run); } catch (e) { console.log('after', String(e).slice(0, 200)); }
			results.push({ run, engine, scenario: scenario.name, steps, error });
			console.log(`${run} | ${scenario.name} | ${Math.round((Date.now() - started) / 1000)} s${error ? ` | ERROR ${error}` : ''}`);
			for (const step of steps) console.log(`    ${step.label}: ${JSON.stringify(brief(step.doc))} ${JSON.stringify(step.selection)}${step.sent.length ? ` sent ${JSON.stringify(step.sent)}` : ''}${step.errors.length ? ` ERRORS ${JSON.stringify(step.errors)}` : ''}`);
			writeFileSync('out/results.json', JSON.stringify(results));
		}
	}
	report(results);
	process.exit(0);
}

/** A short form of a document. */
export function brief(node) {
	if (!node) return null;
	if (node.type === 'text') return node.marks?.length ? `<${node.marks.map((m) => m.type)}>${node.text}</>` : node.text;
	if (node.type === 'mention') return `[@${node.attrs.label}]`;
	if (node.type === 'hardBreak') return '\\n';
	const blocks = node.type === 'doc' || node.type.endsWith('List');
	const inner = (node.content ?? []).map(brief).join(blocks ? ' / ' : '');
	return { doc: inner, paragraph: `P(${inner})`, bulletList: `UL(${inner})`, listItem: `LI(${inner})` }[node.type] ?? `${node.type}(${inner})`;
}

const key = (step) => JSON.stringify([step?.doc, step?.selection, step?.text, step?.html, step?.focused, step?.sent, step?.errors]);
const show = (step) => JSON.stringify([brief(step?.doc), step?.selection, step?.text, step?.dom]);
function report(results) {
	console.log('\n==== COMPARISON ====');
	for (const name of new Set(results.map((r) => r.scenario))) {
		const [base, ...others] = results.filter((r) => r.scenario === name);
		const rows = [];
		for (const other of others)
			for (let i = 0; i < Math.max(base.steps.length, other.steps.length); i++)
				if (key(base.steps[i]) !== key(other.steps[i])) rows.push(`   ${base.run} vs ${other.run}, step ${i + 1} ${base.steps[i]?.label}:\n      ${show(base.steps[i])}\n      ${show(other.steps[i])}`);
		const failed = [base, ...others].filter((r) => r.error).map((r) => r.run);
		console.log(`${rows.length ? 'DIFFERENT' : 'same     '} | ${name}${failed.length ? ` | errors in ${failed}` : ''}`);
		for (const row of rows) console.log(row);
	}
}
