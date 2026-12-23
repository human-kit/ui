// Compiles the built package with the lowest Svelte of its peer range, for the browser and for the
// server, and looks for each name that it imports from Svelte. An application compiles the package
// with its own Svelte, thus a newer feature in the source breaks the applications below it.
// Run it after `pnpm build`. `--svelte 5.30.0` tries another version.

import { execSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
} finally {
	rmSync(dir, { recursive: true, force: true });
}

if (errors.length > 0) {
	console.error(`Svelte ${version}: ${errors.length} errors\n${errors.join('\n')}`);
	process.exit(1);
}
console.log(`Svelte ${version}, the lowest of ${range}: ${count} files of the package compile.`);
