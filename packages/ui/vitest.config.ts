import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { playwright } from '@vitest/browser-playwright';
import { resolve } from 'path';
import { compileForServer, renderOnServer, renderPageOnServer } from './vitest.commands.ts';

// `TEST_BROWSER=webkit` or `TEST_BROWSER=firefox` runs the tests in that browser. The default is
// Chromium. CI runs the positioning parity tests in the other two (see ci.yml).
const BROWSERS = ['chromium', 'firefox', 'webkit'] as const;
const browser = process.env.TEST_BROWSER ?? 'chromium';
if (!(BROWSERS as readonly string[]).includes(browser)) {
	throw new Error(`TEST_BROWSER must be one of ${BROWSERS.join(', ')}, got "${browser}"`);
}

// `TEST_DEVICE=android` or `TEST_DEVICE=iphone` gives the browser the user agent of a phone and a
// touch screen. It is not a real phone: it runs the code that is only for these devices. Use
// `android` with Chromium and `iphone` with WebKit.
const DEVICES: Record<string, { userAgent: string; hasTouch: boolean }> = {
	android: {
		userAgent:
			'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
		hasTouch: true
	},
	iphone: {
		userAgent:
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
		hasTouch: true
	}
};

export default defineConfig({
	plugins: [svelte({ hot: false })],
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		exclude: ['src/**/*-ssr.test.ts'],
		globals: true,
		provide: { chartWidths: process.env.CHART_WIDTHS ?? '' },
		// One test file at a time. In parallel, each file runs in its own iframe, and the browser
		// throttles the frames that are off screen and moves the focus between them: presence
		// exits that wait for a frame stall, and a focus that lands on a trigger opens a tooltip
		// nobody asked for. Serial runs cost a minute; the flakes cost a rerun each.
		fileParallelism: false,
		api: {
			host: '127.0.0.1',
			port: 65121,
			strictPort: false
		},
		alias: {
			// The demos of the docs import the package by its name.
			'@human-kit/ui': resolve(import.meta.dirname, './src/lib'),
			$lib: resolve(import.meta.dirname, './src/lib'),
			'$app/environment': resolve(import.meta.dirname, './src/lib/test-mocks/app-environment.ts'),
			'$app/navigation': resolve(import.meta.dirname, './src/lib/test-mocks/app-navigation.ts'),
			'$app/stores': resolve(import.meta.dirname, './src/lib/test-mocks/app-stores.ts')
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
				// The old editor and the helpers of the parity tests of the composer.
				'src/lib/composer/parity/**',
				'src/lib/test-mocks/**'
			],
			reporter: ['text-summary', 'json-summary', 'lcov'],
			reportsDirectory: './coverage',
			// A floor just under the last measurement (2026-12-07, after the third round of test groups:
			// lines 92.52, statements 89.57, functions 92.05, branches 79.35). The job fails when a change lowers any of them. Raise
			// the numbers when the coverage rises; never lower them to make a change pass.
			// One part of the tests (`TEST_PART`, see ci.yml) cannot reach it: the job that joins them checks it.
			thresholds: process.env.TEST_PART
				? undefined
				: { lines: 92, statements: 89, functions: 92, branches: 79 }
		},
		browser: {
			enabled: true,
			// A query by text matches a part of it. With an exact match, a test that expects no element
			// would also pass when the text is only a part of what the page shows.
			locators: { exact: false },
			// The browser takes the locale and the time zone of the machine. The CI runners are en-US and
			// UTC, and a machine set to en-GB wrote dates day first and the day period as 'am': the tests
			// that type or read segments then failed on that machine only. Both are fixed to the CI values.
			provider: playwright({
				contextOptions: {
					locale: 'en-US',
					timezoneId: 'UTC',
					...DEVICES[process.env.TEST_DEVICE ?? '']
				},
				// Chromium hides the scrollbars of a headless run. `TEST_CLASSIC_SCROLLBARS=1` shows them, so
				// that a right-to-left scroll container has its scrollbar on the left, as on a desktop.
				launchOptions: process.env.TEST_CLASSIC_SCROLLBARS
					? { ignoreDefaultArgs: ['--hide-scrollbars'] }
					: {}
			}),
			instances: [{ browser: browser as (typeof BROWSERS)[number] }],
			headless: true,
			screenshotFailures: false,
			commands: { compileForServer, renderOnServer, renderPageOnServer }
		}
	}
});
