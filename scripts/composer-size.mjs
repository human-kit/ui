// Measures the gzip size of the composer entry (with ProseMirror), of the composer with mentions,
// and of its Markdown and HTML helpers, without the Svelte runtime. It also checks that the root entry of the library holds
// no ProseMirror code.
// Usage: node scripts/composer-size.mjs [--json]
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join, sep } from 'node:path';
import { build } from 'vite';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const root = dirname(fileURLToPath(import.meta.url));
const lib = join(root, '..', 'packages', 'ui', 'src', 'lib').split(sep).join('/');
const fixture = join(root, 'composer-size-fixtures', 'composer.svelte').split(sep).join('/');
const mentionFixture = join(root, 'composer-size-fixtures', 'composer-mention.svelte')
	.split(sep)
	.join('/');

const entries = {
	composer: `import { mount } from 'svelte';\nimport App from ${JSON.stringify(fixture)};\nmount(App, { target: document.body });`,
	// The same composer with Composer.Mention and the parts of Mention.
	'with mention': `import { mount } from 'svelte';\nimport App from ${JSON.stringify(mentionFixture)};\nmount(App, { target: document.body });`,
	markdown: `import { toMarkdown, fromMarkdown } from '${lib}/composer/markdown.ts';\nconsole.log(toMarkdown, fromMarkdown);`,
	html: `import { toHTML, fromHTML } from '${lib}/composer/html.ts';\nconsole.log(toHTML, fromHTML);`,
	'root entry': `import * as all from '${lib}/index.ts';\nconsole.log(all);`
};

async function measure(name, source, external = /^svelte(\/|$)/) {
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
			rollupOptions: { input: entry, external: (id) => external.test(id) }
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
		brotli: brotliCompressSync(code).length,
		// A class name that only the ProseMirror view writes. The server renderer of the composer
		// writes `ProseMirror-separator` too, thus that one does not tell.
		prosemirror: code.includes('ProseMirror-hideselection')
	};
}

const rows = [];
for (const [name, source] of Object.entries(entries))
	rows.push({ name, ...(await measure(name, source)) });
// The code of the composer itself, with ProseMirror left out.
rows.splice(1, 0, {
	name: 'composer only',
	...(await measure('composer only', entries.composer, /^(svelte|prosemirror-[a-z-]+)(\/|$)/))
});

if (process.argv.includes('--json')) {
	console.log(JSON.stringify(rows, null, 2));
} else {
	const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
	console.log('entry           min         gzip        brotli      ProseMirror view');
	for (const row of rows) {
		console.log(
			`${row.name.padEnd(15)} ${kb(row.min).padStart(10)}  ${kb(row.gzip).padStart(10)}  ${kb(row.brotli).padStart(10)}  ${row.prosemirror ? 'yes' : 'no'}`
		);
	}
}
const leaked = rows.find((row) => row.name === 'root entry')?.prosemirror;
if (leaked) {
	console.error('The root entry holds ProseMirror code.');
	process.exitCode = 1;
}
