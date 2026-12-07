import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'path';

export default defineConfig({
	plugins: [svelte({ hot: false })],
	test: {
		include: ['src/**/*-ssr.test.ts'],
		globals: true,
		environment: 'node',
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*.{ts,svelte}'],
			exclude: [
				'src/lib/**/*.test.ts',
				'src/lib/**/*-test.svelte',
				'src/lib/**/*.d.ts',
				'src/lib/test-utils/**',
				'src/lib/test-mocks/**'
			],
			reporter: ['text-summary', 'json-summary'],
			reportsDirectory: './coverage-ssr',
			// The server render of the components, alone: its own floor, not merged with the browser
			// run. First measurement (2026-12-07): lines 26.54, statements 25.45, functions 31.32,
			// branches 19.56. Raise the numbers when the coverage rises; never lower them.
			thresholds: { lines: 26, statements: 25, functions: 31, branches: 19 }
		},
		alias: {
			$lib: resolve(__dirname, './src/lib'),
			'$app/environment': resolve(__dirname, './src/lib/test-mocks/app-environment.ts'),
			'$app/navigation': resolve(__dirname, './src/lib/test-mocks/app-navigation.ts'),
			'$app/stores': resolve(__dirname, './src/lib/test-mocks/app-stores.ts')
		}
	}
});
