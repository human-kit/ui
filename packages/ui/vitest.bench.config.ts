import { defineConfig } from 'vitest/config';
import base from './vitest.config.ts';

// The Tree benchmark: `pnpm exec vitest run --config vitest.bench.config.ts`. Kept out of the
// test run, since it takes minutes and asserts nothing. The include list replaces the base one
// rather than merging with it, or the whole suite would run too.
export default defineConfig({
	...base,
	test: {
		...base.test,
		include: [process.env.TREE_BENCH_FILE ?? 'src/bench/**/*.perf.ts'],
		exclude: []
	}
});
