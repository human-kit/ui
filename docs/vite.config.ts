import devtoolsJson from 'vite-plugin-devtools-json';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { demoHighlight } from '@human-kit/markdown/vite';
import path from 'path';
import { sharedClassesHighlight } from './src/lib/docs/shared-classes-plugin.ts';

export default defineConfig(() => ({
	plugins: [sharedClassesHighlight(), demoHighlight(), tailwindcss(), sveltekit(), devtoolsJson()],
	resolve: {
		alias: {
			'@human-kit/ui': path.resolve(import.meta.dirname, '../packages/ui/src/lib')
		}
	}
}));
