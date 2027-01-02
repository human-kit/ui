// Measures the gzip size of the entries that position a floating panel, without the Svelte
// runtime, and of the positioning code alone.
// Usage: node scripts/floating-size.mjs [--json]
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join, sep } from 'node:path';
import { build } from 'vite';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const root = dirname(fileURLToPath(import.meta.url));
const lib = join(root, '..', 'packages', 'ui', 'src', 'lib').split(sep).join('/');

const components = [
	'popover',
	'menu',
	'select',
	'combobox',
	'tooltip',
	'mention',
	'datepicker',
	'toast'
];

const entries = {
	// The action that positions a panel, with all that it imports.
	'floating action': `import { floating } from '${lib}/primitives/floating.ts';\nconsole.log(floating);`
};
for (const name of components) {
	entries[name] = `import * as all from '${lib}/${name}/index.ts';\nconsole.log(all);`;
}

async function measure(name, source) {
	const entry = `\0entry:${name}.js`;
	const result = await build({
		logLevel: 'silent',
		configFile: false,
		plugins: [
			svelte({ preprocess: vitePreprocess(), compilerOptions: { runes: true } }),
			{
				name: 'entry',
				resolveId: (id) => (id === entry ? id : null),
				load: (id) => (id === entry ? source : null)
			}
		],
		build: {
			write: false,
			minify: true,
			target: 'es2022',
			rolldownOptions: { input: entry, external: (id) => /^(svelte|esm-env)(\/|$)/.test(id) }
		}
	});
	const output = (Array.isArray(result) ? result[0] : result).output;
	const code = output
		.filter((chunk) => chunk.type === 'chunk')
		.map((chunk) => chunk.code)
		.join('\n');
	return {
		min: Buffer.byteLength(code),
		gzip: gzipSync(code, { level: 9 }).length,
		brotli: brotliCompressSync(code).length
	};
}

const rows = [];
for (const [name, source] of Object.entries(entries))
	rows.push({ name, ...(await measure(name, source)) });

if (process.argv.includes('--json')) {
	console.log(JSON.stringify(rows, null, 2));
} else {
	const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
	console.log('entry             min         gzip        brotli');
	for (const row of rows) {
		console.log(
			`${row.name.padEnd(15)} ${kb(row.min).padStart(10)}  ${kb(row.gzip).padStart(10)}  ${kb(row.brotli).padStart(10)}`
		);
	}
}
