// One in-memory Vite build of one demo, against one subject.
//
//   weight   the demo, mounted once
//   stub     the same with the library swapped for stubs
//   harness  the demo with the functions that the runtime measurements call
//   server   the demo for a server render

import { createRequire } from 'node:module';
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { build, version as viteVersion } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { BENCH, DEMOS, PACKAGE_DIR, ROOT, slashes } from './paths.mjs';
import { exportTarget } from './subject.mjs';
import { isLibrary, stubPlugin } from './stub-plugin.mjs';

const ENTRY = '\0bench-entry.js';

// Vite 8 bundles with Rolldown, which has other names for two options.
const ROLLDOWN = Number(viteVersion.split('.')[0]) >= 8;
const oneChunk = ROLLDOWN ? { codeSplitting: false } : { inlineDynamicImports: true };

// Old versions declare dependencies that the current one does not. They come from the
// repository, so that every version is built with the same ones.
const require = createRequire(join(ROOT, 'package.json'));
const fallbackImporters = () => [
	join(PACKAGE_DIR, 'package.json'),
	realpathSync(require.resolve('svelte/package.json'))
];

const inside = (path, dir) => slashes(path).startsWith(`${slashes(dir)}/`);

function subjectPlugin(subject, server) {
	const dirs = [subject.dir, realpathSync(subject.dir)];
	const conditions = server ? ['svelte', 'node', 'default'] : ['svelte', 'default'];
	return {
		name: 'bench-subject',
		enforce: 'pre',
		async resolveId(id, importer, options) {
			if (isLibrary(id)) {
				const target = exportTarget(subject, id, conditions);
				if (!target) throw new Error(`${id} is not exported by ${subject.version}`);
				return target;
			}
			const bare = /^[@a-z]/i.test(id) && !/^[a-z]:/i.test(id) && !id.startsWith('virtual:');
			if (!bare || !importer || id === 'svelte' || id.startsWith('svelte/')) return null;
			if (!dirs.some((dir) => inside(importer, dir))) return null;
			const own = await this.resolve(id, importer, { ...options, skipSelf: true });
			if (own) return own;
			for (const from of fallbackImporters()) {
				const found = await this.resolve(id, from, { ...options, skipSelf: true });
				if (found) return found;
			}
			throw new Error(`${subject.version} needs "${id}", which is not installed in the repository`);
		}
	};
}

// A worker builds hundreds of demos over the same files. Resolving and reading each one again
// is most of the time of a build on a slow disk, so both are kept for the life of the process.
const resolved = new Map();
const sources = new Map();

function cachePlugin(server) {
	const cacheable = (path) => path && !path.startsWith('\0') && !path.includes('?');
	const known = (path) => slashes(path).includes('/node_modules/') || inside(path, PACKAGE_DIR);
	return {
		name: 'bench-cache',
		enforce: 'pre',
		async resolveId(id, importer, options) {
			// The imports of the demos depend on the build: the real library or the stubs.
			if (!importer || !cacheable(importer) || !known(importer)) return null;
			// A client and a server build resolve the same import to different files.
			const key = `${server}\0${importer}\0${id}`;
			if (!resolved.has(key)) {
				resolved.set(key, await this.resolve(id, importer, { ...options, skipSelf: true }));
			}
			return resolved.get(key);
		},
		load(id) {
			if (!cacheable(id) || !/\.(js|svelte)$/.test(id) || !known(id)) return null;
			if (!sources.has(id)) sources.set(id, readFileSync(id, 'utf8'));
			return sources.get(id);
		}
	};
}

const demoFile = (demo) => JSON.stringify(slashes(join(DEMOS, `${demo}.svelte`)));

const ENTRIES = {
	weight: (demo) =>
		`import { mount } from 'svelte';\nimport App from ${demoFile(demo)};\nmount(App, { target: document.getElementById('app') });`,
	harness: (demo) =>
		`import { start } from ${JSON.stringify(slashes(join(BENCH, 'lib', 'harness.svelte.js')))};\nimport App from ${demoFile(demo)};\nstart(App);`,
	server: (demo) =>
		`import { render } from 'svelte/server';\nimport App from ${demoFile(demo)};\nexport const run = () => render(App);`
};
ENTRIES.stub = ENTRIES.weight;

/** Builds `code` as the entry. `server` makes one self-contained module for Node. */
export async function bundle({ subject, code, stub = false, server = false }) {
	const result = await build({
		logLevel: 'silent',
		configFile: false,
		envFile: false,
		root: ROOT,
		mode: 'production',
		resolve: { dedupe: ['svelte'] },
		plugins: [
			{
				name: 'bench-entry',
				resolveId: (id) => (id === ENTRY ? id : null),
				load: (id) => (id === ENTRY ? code : null)
			},
			...(stub ? [stubPlugin()] : []),
			cachePlugin(server),
			...(subject ? [subjectPlugin(subject, server)] : []),
			// The class of a scoped style comes from its text, not from the path of its file:
			// two builds of one version from two folders must give the same bytes.
			svelte({
				configFile: false,
				compilerOptions: { dev: false, cssHash: ({ css, hash }) => `svelte-${hash(css)}` }
			})
		],
		ssr: server ? { noExternal: true } : {},
		build: {
			write: false,
			// The minifier of the bundler, which is what an application gets by default.
			minify: true,
			target: 'es2022',
			modulePreload: false,
			reportCompressedSize: false,
			ssr: server ? true : false,
			[ROLLDOWN ? 'rolldownOptions' : 'rollupOptions']: {
				input: ENTRY,
				output: { ...oneChunk, format: 'es' }
			}
		}
	});
	const output = (Array.isArray(result) ? result[0] : result).output;
	const js = output
		.filter((chunk) => chunk.type === 'chunk')
		.map((chunk) => chunk.code)
		.join('\n');
	const css = output
		.filter((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'))
		.map((asset) => String(asset.source))
		.join('\n');
	const modules = output.flatMap((chunk) => Object.keys(chunk.modules ?? {}));
	return { js, css, modules };
}

const sizes = (text) => {
	const buffer = Buffer.from(text);
	return {
		own: buffer.length,
		gzip: text ? gzipSync(buffer, { level: 9 }).length : 0,
		brotli: text
			? brotliCompressSync(buffer, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length
			: 0
	};
};

// The files of the subject that went into a build, relative to it.
function inputsOf(subject, modules) {
	const dirs = [...new Set([subject.dir, realpathSync(subject.dir)].map(slashes))];
	const files = modules.map((id) => slashes(id).replace(/\?.*$/, ''));
	const inside = files.flatMap((file) =>
		dirs
			.filter((dir) => file.startsWith(`${dir}/`))
			.map((dir) => file.slice(dir.length + 1))
			.filter((path) => !path.startsWith('node_modules/'))
	);
	return [...new Set(inside)].sort();
}

export async function buildDemo({ subject, demo, mode }) {
	const server = mode === 'server';
	const stub = mode === 'stub';
	const built = await bundle({
		subject: stub ? null : subject,
		code: ENTRIES[mode](demo),
		stub,
		server
	});
	if (mode !== 'weight' && mode !== 'stub') return { js: built.js, css: built.css };
	if (stub && subject && built.modules.some((id) => inside(id, subject.dir))) {
		throw new Error(`the stubbed build of ${demo} still has library code`);
	}
	const js = sizes(built.js);
	const css = sizes(built.css);
	return {
		inputs: subject ? inputsOf(subject, built.modules) : [],
		js: built.js,
		css: built.css,
		own: js.own + css.own,
		gzip: js.gzip + css.gzip,
		brotli: js.brotli + css.brotli
	};
}
