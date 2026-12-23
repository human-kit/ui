import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import path from 'path';
export default defineConfig({
	root: __dirname,
	plugins: [svelte()],
	resolve: { alias: { '@human-kit/ui': path.resolve(__dirname, '../../packages/ui/src/lib') } },
	build: { outDir: process.env.OUT || 'dist', emptyOutDir: true, sourcemap: true, minify: process.env.NOMIN ? false : true }
});
