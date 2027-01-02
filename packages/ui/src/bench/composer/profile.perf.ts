import { it } from 'vitest';
import { cdp, commands } from 'vitest/browser';
import { SCENARIOS, ENGINES, only, settle } from './scenarios.js';

type ProfileNode = {
	id: number;
	callFrame: { functionName: string; url: string };
	hitCount: number;
	children?: number[];
};
type Profile = {
	nodes: ProfileNode[];
	startTime: number;
	endTime: number;
	samples: number[];
	timeDeltas: number[];
};

/** Where the time of each scenario goes: own time and total time for each function. */
it('profile', { timeout: 3_000_000 }, async () => {
	if (!import.meta.env.VITE_BENCH_PROFILE) return;
	const session = cdp() as unknown as {
		send(method: string, params?: unknown): Promise<{ profile: Profile }>;
	};
	await session.send('Profiler.enable');
	await session.send('Profiler.setSamplingInterval', { interval: 100 });
	let out = '';
	for (const scenario of SCENARIOS) {
		if (only && !scenario.name.includes(only)) continue;
		for (const engine of ENGINES) {
			await scenario.run(engine);
			await session.send('Profiler.start');
			for (let i = 0; i < 4; i++) {
				await scenario.run(engine);
				await settle();
			}
			const { profile } = await session.send('Profiler.stop');
			const byId = new Map(profile.nodes.map((node) => [node.id, node]));
			const self = new Map<number, number>();
			profile.samples.forEach((id, i) =>
				self.set(id, (self.get(id) ?? 0) + profile.timeDeltas[i] / 1000)
			);
			const own = new Map<string, number>();
			const total = new Map<string, number>();
			const name = (node: ProfileNode) =>
				`${node.callFrame.functionName || '(anonymous)'} ${node.callFrame.url.split('/').pop()?.split('?')[0] ?? ''}`;
			const walk = (id: number, stack: Set<string>): number => {
				const node = byId.get(id) as ProfileNode;
				const key = name(node);
				const fresh = !stack.has(key);
				if (fresh) stack.add(key);
				let time = self.get(id) ?? 0;
				own.set(key, (own.get(key) ?? 0) + time);
				for (const child of node.children ?? []) time += walk(child, stack);
				if (fresh) {
					stack.delete(key);
					total.set(key, (total.get(key) ?? 0) + time);
				}
				return time;
			};
			walk(profile.nodes[0].id, new Set());
			const table = (map: Map<string, number>, count: number) =>
				[...map]
					.filter(([key]) => !key.startsWith('(idle)'))
					.sort((a, b) => b[1] - a[1])
					.slice(0, count)
					.map(([key, time]) => `${(time / 4).toFixed(2).padStart(8)}  ${key}`)
					.join('\n');
			out += `\n## ${scenario.name} (${engine.name}), ms for each run\n-- own\n${table(own, 22)}\n-- total\n${table(total, 34)}\n`;
			await commands.writeFile('./results/composer-profile.txt', out);
		}
	}
});
