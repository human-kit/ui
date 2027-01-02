import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { playwright } from '@vitest/browser-playwright';
import { resolve } from 'path';
import { renderDemoOnServer } from './vitest.commands.ts';

// Browser-mode tests for the docs app (real Chromium via Playwright), mirroring
// the library's setup in ../packages/ui. Used for behaviour that only manifests
// in a real browser with component lifecycle — e.g. the TOC registry across
// client-side page swaps.

// The server renders of `demo-hydration.test.ts` are in this process: it needs the time zone that
// `contextOptions` gives to the browser.
process.env.TZ = 'UTC';

export default defineConfig({
	// Tailwind, so that a test that imports `app.css` gets the classes the site ships: the
	// open/close of a panel lives in them, and without them a panel stuck closed looks open.
	plugins: [tailwindcss(), svelte({ hot: false })],
	// Every dependency is found before the first test. One that a page needs later makes Vite bundle
	// again and reload, and the test files that run at that moment fail. It happens only with no
	// cache, thus on CI.
	optimizeDeps: {
		entries: [
			'src/**/*.test.ts',
			'src/{content,lib}/**/*.svelte',
			'../packages/ui/src/lib/**/*.svelte'
		]
	},
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		globals: true,
		api: { host: '127.0.0.1', port: 65122, strictPort: false },
		alias: {
			'@human-kit/ui': resolve(import.meta.dirname, '../packages/ui/src/lib'),
			// SvelteKit's own alias, which the docs content uses to reach the
			// components a page renders (<Demo>, <ApiReference>).
			$lib: resolve(import.meta.dirname, 'src/lib'),
			// SvelteKit isn't loaded under vitest, so `$app/*` is stubbed (see
			// src/lib/docs/test-stubs). Lets components that read the route/theme render.
			'$app/environment': resolve(
				import.meta.dirname,
				'src/lib/docs/test-stubs/app-environment.ts'
			),
			'$app/paths': resolve(import.meta.dirname, 'src/lib/docs/test-stubs/app-paths.ts'),
			'$app/navigation': resolve(import.meta.dirname, 'src/lib/docs/test-stubs/app-navigation.ts'),
			'$app/state': resolve(import.meta.dirname, 'src/lib/docs/test-stubs/app-state.svelte.ts')
		},
		browser: {
			enabled: true,
			commands: { renderDemoOnServer },
			// A query by text matches a part of it. With an exact match, a test that expects no element
			// would also pass when the text is only a part of what the page shows.
			locators: { exact: false },
			// The browser takes the locale and the time zone of the machine. The CI runners are en-US and
			// UTC, and a machine set to en-GB wrote dates day first and the day period as 'am': the tests
			// that type or read segments then failed on that machine only. Both are fixed to the CI values.
			provider: playwright({ contextOptions: { locale: 'en-US', timezoneId: 'UTC' } }),
			instances: [{ browser: (process.env.TEST_BROWSER ?? 'chromium') as 'chromium' }],
			headless: true,
			screenshotFailures: false
		}
	}
});
