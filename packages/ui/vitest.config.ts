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
				// The helpers of the parity tests of the positioning code.
				'src/lib/internal/floating/parity/**',
				'src/lib/test-mocks/**'
			],
			reporter: ['text-summary', 'json-summary', 'lcov'],
			reportsDirectory: './coverage',
			// A floor just under the last measurement (2026-12-07, after the third round of test groups:
			// lines 92.52, statements 89.57, functions 92.05, branches 79.35). The job fails when a change lowers any of them. Raise
			// the numbers when the coverage rises; never lower them to make a change pass.
			thresholds: { lines: 92, statements: 89, functions: 92, branches: 79 }
		},
		browser: {
			enabled: true,
			api: {
				host: '127.0.0.1',
				port: 65121,
				strictPort: false
			},
			// The browser takes the locale and the time zone of the machine. The CI runners are en-US and
			// UTC, and a machine set to en-GB wrote dates day first and the day period as 'am': the tests
			// that type or read segments then failed on that machine only. Both are fixed to the CI values.
			provider: playwright({ contextOptions: { locale: 'en-US', timezoneId: 'UTC' } }),
			instances: [{ browser: 'chromium' }],
			headless: true,
			screenshotFailures: false,
			commands: { renderOnServer }
		}
	}
});
