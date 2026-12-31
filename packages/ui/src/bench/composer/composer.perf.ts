import { it } from 'vitest';
import { cdp, commands } from 'vitest/browser';
import { reference, type Engine } from '../../lib/composer/parity/engines.js';
import {
	DOCS,
	ENGINES,
	SCENARIOS,
	caretAt,
	key,
	mount,
	nativeKey,
	only,
	settle,
	type Mounted
} from './scenarios.js';

const quantile = (values: number[], q: number) => {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
const round = (value: number) => Math.round(value * 1000) / 1000;

it('time', { timeout: 3_000_000 }, async () => {
	const rows: Record<string, unknown>[] = [];
	for (const scenario of SCENARIOS) {
		if (only && !scenario.name.includes(only)) continue;
		const samples: Record<string, number[]> = {};
		for (let r = -1; r < scenario.rounds; r++) {
			const order = r % 2 ? ENGINES : [...ENGINES].reverse();
			for (const engine of order) {
				const result = await scenario.run(engine);
				if (r >= 0) (samples[engine.name] ??= []).push(...result);
				await settle();
			}
		}
		const row: Record<string, unknown> = { scenario: scenario.name };
		if (scenario.native) {
			const m = mount(reference, DOCS[scenario.native.doc]);
			const html = m.element.innerHTML;
			m.unmount();
			const native: number[] = [];
			for (let r = 0; r < 12; r++) native.push(...(await nativeKey(html, scenario.native.place)));
			row['native (ms)'] = round(quantile(native, 0.5));
		}
		for (const engine of ENGINES) {
			const values = samples[engine.name];
			row[`${engine.name} (ms)`] = round(quantile(values, 0.5));
			row[`${engine.name} p25-p75`] =
				`${round(quantile(values, 0.25))}-${round(quantile(values, 0.75))}`;
			row.n = values.length;
		}
		if (ENGINES.length === 2) {
			const before = row['prosemirror (ms)'] as number;
			const after = row['own (ms)'] as number;
			row.change = `${(((after - before) / before) * 100).toFixed(1)}%`;
		}
		rows.push(row);
		await commands.writeFile('./results/composer-time.json', JSON.stringify(rows, null, '\t'));
	}
});

it('memory', { timeout: 600_000 }, async () => {
	const session = cdp() as unknown as {
		send(method: string, params?: unknown): Promise<{ usedSize: number }>;
	};
	const heap = async () => {
		for (let i = 0; i < 3; i++) await session.send('HeapProfiler.collectGarbage');
		return (await session.send('Runtime.getHeapUsage')).usedSize;
	};
	const rows: Record<string, unknown>[] = [];
	const measure = async (
		name: string,
		count: number,
		make: (engine: Engine) => Promise<Mounted>
	) => {
		if (only && !name.includes(only)) return;
		const row: Record<string, unknown> = { scenario: name };
		for (const engine of ENGINES) {
			// The first pass fills the caches of the engine (schema, parser).
			(await make(engine)).unmount();
			const results: number[] = [];
			for (let r = 0; r < 3; r++) {
				const before = await heap();
				const all: Mounted[] = [];
				for (let i = 0; i < count; i++) all.push(await make(engine));
				const after = await heap();
				results.push((after - before) / count / 1024);
				for (const m of all) m.unmount();
				all.length = 0;
			}
			const left = await heap();
			for (let i = 0; i < count; i++) (await make(engine)).unmount();
			row[`${engine.name} (kB)`] = round(quantile(results, 0.5));
			row[`${engine.name} kept after unmount (kB)`] = round(((await heap()) - left) / count / 1024);
		}
		rows.push(row);
	};
	const typed = async (engine: Engine, doc: string, keys: number) => {
		const m = mount(engine, DOCS[doc]);
		caretAt(m, 'end');
		for (let i = 0; i < keys; i++) await key(m, i % 6 === 5 ? ' ' : 'x');
		return m;
	};
	await measure('memory: empty', 50, async (engine) => mount(engine, DOCS.empty));
	await measure('memory: 1 paragraph', 50, async (engine) => mount(engine, DOCS['1 paragraph']));
	await measure('memory: 2000 paragraphs', 2, async (engine) =>
		mount(engine, DOCS['2000 paragraphs'])
	);
	await measure('memory: 500 mentions', 4, async (engine) => mount(engine, DOCS['500 mentions']));
	await measure('memory: 300 keys typed', 12, (engine) => typed(engine, '1 paragraph', 300));
	await commands.writeFile('./results/composer-memory.json', JSON.stringify(rows, null, '\t'));
});
