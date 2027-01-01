import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { humandocsMarkdown } from '@human-kit/markdown';
import { highlight } from '@human-kit/markdown/shiki';
import rehypeSlug from 'rehype-slug';
import { rehypeCodeCopy } from './src/lib/docs/markdown/rehype-code-copy.js';
import { rehypeTableScroll } from './src/lib/docs/markdown/rehype-table-scroll.js';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	extensions: ['.svelte', '.md'],
	preprocess: [
		vitePreprocess(),
		humandocsMarkdown({
			rehypePlugins: [rehypeSlug, rehypeCodeCopy, rehypeTableScroll],
			highlight
		})
	],
	compilerOptions: {
		runes: true,
		// The library keeps some `use:` actions: an attachment costs more memory there. A
		// `svelte-ignore` comment in the source would warn with the lowest Svelte of the peer range.
		warningFilter: (warning) => warning.code !== 'action_deprecated'
	},
	kit: {
		adapter: adapter({ runtime: 'nodejs22.x' }),
		alias: {
			'@human-kit/ui/*': '../packages/ui/src/lib/*',
			'@human-kit/ui': '../packages/ui/src/lib'
		}
	}
};

export default config;
