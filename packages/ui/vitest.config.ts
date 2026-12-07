import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { playwright } from '@vitest/browser-playwright';
import { resolve } from 'path';
import { renderOnServer } from './vitest.commands';

export default defineConfig({
	plugins: [svelte({ hot: false })],
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		exclude: ['src/**/*-ssr.test.ts'],
		globals: true,
		// One test file at a time. In parallel, each file runs in its own iframe, and the browser
		// throttles the frames that are off screen and moves the focus between them: presence
		// exits that wait for a frame stall, and a focus that lands on a trigger opens a tooltip
		// nobody asked for. Serial runs cost a minute; the flakes cost a rerun each.
		fileParallelism: false,
		alias: {
			$lib: resolve(__dirname, './src/lib'),
			'$app/environment': resolve(__dirname, './src/lib/test-mocks/app-environment.ts'),
			'$app/navigation': resolve(__dirname, './src/lib/test-mocks/app-navigation.ts'),
			'$app/stores': resolve(__dirname, './src/lib/test-mocks/app-stores.ts')
		},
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
			reporter: ['text-summary', 'json-summary', 'lcov'],
			reportsDirectory: './coverage',
			// A floor just under the last measurement (2026-12-07, after the second round of test groups:
			// lines 92.30, statements 89.33, functions 92.05, branches 78.90). The job fails when a change lowers any of them. Raise
			// the numbers when the coverage rises; never lower them to make a change pass.
			thresholds: { lines: 92, statements: 89, functions: 92, branches: 78 }
		},
		browser: {
			enabled: true,
			api: {
				host: '127.0.0.1',
				port: 65121,
				strictPort: false
			},
			provider: playwright(),
			instances: [{ browser: 'chromium' }],
			headless: true,
			screenshotFailures: false,
			commands: { renderOnServer }
		}
	}
});
