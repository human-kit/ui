import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	compilerOptions: {
		runes: true,
		// The library keeps some `use:` actions: an attachment costs more memory there. A
		// `svelte-ignore` comment in the source would warn with the lowest Svelte of the peer range.
		warningFilter: (warning) => warning.code !== 'action_deprecated'
	},
	kit: {}
};

export default config;
