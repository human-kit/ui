// Compiles the built package with the lowest Svelte of its peer range, for the browser and for the
// server, and looks for each name that it imports from Svelte. An application compiles the package
// with its own Svelte, thus a newer feature in the source breaks the applications below it.
// It also renders `renderTwice` with that version: a server that renders one time gives no error, and
// then the page moves when it hydrates. And the HTML must be that of the part alone, as the client
// renders it: in the body, and with nothing in the head, also on a dev server (`hmr`).
// Run it after `pnpm build`. `--svelte 5.30.0` tries another version.

import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ui = resolve(dirname(fileURLToPath(import.meta.url)), '../packages/ui');
const range = JSON.parse(readFileSync(join(ui, 'package.json'), 'utf8')).peerDependencies.svelte;
const flag = process.argv.indexOf('--svelte');
const version = flag > 0 ? process.argv[flag + 1] : range.replace(/^\^/, '');
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`The range must be ^x.y.z, got ${range}`);

const dir = mkdtempSync(join(tmpdir(), 'svelte-range-'));
const errors = [];
let count = 0;
try {
	writeFileSync(join(dir, 'package.json'), '{ "private": true }');
	execSync(`npm install --ignore-scripts --no-audit --no-fund svelte@${version}`, { cwd: dir });
	const svelte = join(dir, 'node_modules/svelte');
	const load = (file) => import(pathToFileURL(join(svelte, file)).href);
	const { compile, compileModule, VERSION } = await load('src/compiler/index.js');
	if (VERSION !== version) throw new Error(`Installed Svelte ${VERSION}, not ${version}`);
	const { exports } = JSON.parse(readFileSync(join(svelte, 'package.json'), 'utf8'));

	const imports = new Map();
	for (const file of readdirSync(join(ui, 'dist'), { recursive: true })) {
		// npm does not publish the tests (`files` of the package).
		if (!/\.(svelte|js)$/.test(file) || /[.-](test|spec)\.|test-/.test(file)) continue;
		const source = readFileSync(join(ui, 'dist', file), 'utf8');
		for (const [, names, from] of source.matchAll(
			/import\s*\{([^}]*)\}\s*from\s*['"](svelte(?:\/[\w/-]+)?)['"]/g
		)) {
			for (const name of names.split(',').map((it) => it.trim().split(/\s+as\s+/)[0])) {
				if (name && !name.startsWith('type ')) imports.set(`${from} ${name}`, file);
			}
		}
		if (!/\.svelte(\.js)?$/.test(file)) continue;
		count++;
		// Svelte before 5.34.2 keeps a `declare` field as a real one, which overwrites with
		// `undefined` what the constructor of the parent class set. It compiles with no error.
		if (file.endsWith('.svelte') && /^\s*(?:\w+ )*declare /m.test(source)) {
			errors.push(`${file}: a \`declare\` field. Give the type to the parent class instead`);
		}
		// Svelte before 5.34.0 computes a `#field = $derived(...)` on the server before the
		// constructor runs, thus it reads fields that have no value. It waits for a public field.
		if (/^\s*#\w+ = \$derived(?:\.by)?\(/m.test(source)) {
			errors.push(`${file}: a \`#field\` with \`$derived\`. Use \`private field\` instead`);
		}
		for (const generate of ['client', 'server']) {
			try {
				(file.endsWith('.js') ? compileModule : compile)(source, { generate, filename: file });
			} catch (error) {
				errors.push(`${file} (${generate}): ${error.message.split('\n')[0]}`);
			}
		}
	}

	for (const [key, file] of imports) {
		const [from, name] = key.split(' ');
		const entry = exports[from.replace('svelte', '.')];
		const target = entry?.browser ?? entry?.default;
		if (!target || !(name in (await load(target)))) errors.push(`${file}: no ${name} in ${from}`);
	}
	if (count === 0) throw new Error('No component in packages/ui/dist: run `pnpm build` first');

	// Node cannot import a `.svelte` file, thus each one becomes a module.
	writeFileSync(join(dir, 'package.json'), '{ "private": true, "type": "module" }');
	const { render } = await load('src/server/index.js');
	for (const hmr of [false, true]) {
		const mode = hmr ? 'hmr, as a dev server' : 'production';
		const out = join(dir, hmr ? 'hmr' : 'production');
		mkdirSync(out);
		const emit = (name, source) => {
			const options = { generate: 'server', filename: name, hmr };
			const code = name.endsWith('.svelte') ? compile(source, options).js.code : source;
			const file = join(out, name.replace(/\.svelte$/, '.svelte.js'));
			writeFileSync(file, code.replace(/\.svelte(['"])/g, '.svelte.js$1'));
			return pathToFileURL(file).href;
		};
		for (const name of ['head-once.js', 'render-twice.js', 'render-twice.svelte']) {
			emit(name, readFileSync(join(ui, 'dist/primitives', name), 'utf8'));
		}
		const { default: Page } = await import(
			emit(
				'page.svelte',
				`<script>
					import { renderTwice } from './render-twice.js';
					const passes = [];
					const twice = renderTwice(part, () => passes.length === 1);
				</script>
				{#snippet part()}<b>{passes.push(1)}</b>{/snippet}
				{@render twice()}`
			)
		);
		const { default: Alone } = await import(
			emit('alone.svelte', `{#snippet part()}<b>{2}</b>{/snippet}{@render part()}`)
		);
		const { body, head } = render(Page);
		const alone = render(Alone).body;
		if (body !== alone) errors.push(`renderTwice (${mode}): expected ${alone}, got ${body}`);
		if (head !== '') errors.push(`renderTwice (${mode}): expected no head, got ${head}`);
	}
} finally {
	rmSync(dir, { recursive: true, force: true });
}

if (errors.length > 0) {
	console.error(`Svelte ${version}: ${errors.length} errors\n${errors.join('\n')}`);
	process.exit(1);
}
console.log(`Svelte ${version}, the lowest of ${range}: ${count} files of the package compile.`);
