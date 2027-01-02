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
				// The helpers of the parity tests of the positioning code.
				'src/lib/internal/floating/parity/**',
				// The old editor and the helpers of the parity tests of the composer.
				'src/lib/composer/parity/**',
				// The editor runs in the browser. The server uses only its schema and its document,
				// to write the first HTML of the composer.
				'src/lib/internal/editor/**',
				'src/lib/test-mocks/**'
			],
			reporter: ['text-summary', 'json-summary'],
			reportsDirectory: './coverage-ssr',
			// The server render of the components, alone: its own floor, not merged with the browser
			// run. Last measurement in CI (2026-12-07, with the harness sweep): lines 37.2, statements 35.86,
			// functions 44.18, branches 29.79. Raise the numbers when the coverage rises; never lower them.
			thresholds: { lines: 37, statements: 35, functions: 44, branches: 29 }
		},
		alias: {
			$lib: resolve(import.meta.dirname, './src/lib'),
			'$app/environment': resolve(import.meta.dirname, './src/lib/test-mocks/app-environment.ts'),
			'$app/navigation': resolve(import.meta.dirname, './src/lib/test-mocks/app-navigation.ts'),
			'$app/stores': resolve(import.meta.dirname, './src/lib/test-mocks/app-stores.ts')
		}
	}
});
