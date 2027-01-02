// A subject is one build of the library: an unpacked package. It comes from npm
// (`npm:1.2.3`, `npm:latest`), from a `.tgz` of `pnpm pack`, or from a package folder with a
// built `dist/`.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync
} from 'node:fs';
import { join, resolve } from 'node:path';
import { compareVersions, isStable } from '../core/index.mjs';
import { CACHE, PACKAGE } from './paths.mjs';

// npm is a script on Windows and needs a shell there. Every argument is built here from a
// validated version, never from free text.
const npm = (args, options = {}) =>
	execFileSync('npm', args, {
		encoding: 'utf8',
		shell: process.platform === 'win32',
		stdio: ['ignore', 'pipe', 'pipe'],
		maxBuffer: 64 * 1024 * 1024,
		...options
	});

let registry = null;

/** The versions on npm and the date of each. */
export function published() {
	if (!registry) {
		const time = JSON.parse(npm(['view', PACKAGE, 'time', '--json']));
		const latest = npm(['view', PACKAGE, 'version']).trim();
		const versions = Object.keys(time).filter(isStable).sort(compareVersions);
		registry = { versions, time, latest };
	}
	return registry;
}

const readPackage = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

// Unpacked aside and renamed: two processes can ask for the same version at the same time.
function unpack(tgz, target) {
	if (existsSync(join(target, 'package', 'package.json'))) return join(target, 'package');
	const partial = `${target}.partial-${process.pid}`;
	rmSync(partial, { recursive: true, force: true });
	mkdirSync(partial, { recursive: true });
	// Relative names only: GNU tar reads `C:` in a path as a remote host.
	copyFileSync(tgz, join(partial, 'pack.tgz'));
	execFileSync('tar', ['-xzf', 'pack.tgz'], { cwd: partial });
	rmSync(join(partial, 'pack.tgz'));
	rmSync(target, { recursive: true, force: true });
	try {
		renameSync(partial, target);
	} catch (error) {
		if (!existsSync(join(target, 'package', 'package.json'))) throw error;
		rmSync(partial, { recursive: true, force: true });
	}
	return join(target, 'package');
}

function fromNpm(version) {
	const target = join(CACHE, 'versions', version);
	if (existsSync(join(target, 'package', 'package.json'))) return join(target, 'package');
	const tarballs = join(CACHE, 'tarballs', `${version}-${process.pid}`);
	mkdirSync(tarballs, { recursive: true });
	npm(['pack', `${PACKAGE}@${version}`], { cwd: tarballs });
	const dir = unpack(join(tarballs, `human-kit-ui-${version}.tgz`), target);
	rmSync(tarballs, { recursive: true, force: true });
	return dir;
}

export function resolveSubject(spec) {
	let dir;
	let source = 'local';
	if (spec.startsWith('npm:')) {
		let version = spec.slice(4);
		if (version === 'latest') version = published().latest;
		if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version)) {
			throw new Error(`not a version: ${spec}`);
		}
		dir = fromNpm(version);
		source = 'npm';
	} else {
		const path = resolve(spec);
		if (!existsSync(path)) throw new Error(`does not exist: ${spec}`);
		if (statSync(path).isFile()) {
			const hash = createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 12);
			dir = unpack(path, join(CACHE, 'local', hash));
		} else dir = path;
	}
	const pkg = readPackage(dir);
	if (pkg.name !== PACKAGE) throw new Error(`${spec} is ${pkg.name}, not ${PACKAGE}`);
	if (!existsSync(join(dir, 'dist'))) {
		throw new Error(`no dist/ in ${spec}: build it first (pnpm run build)`);
	}
	return { spec, source, version: pkg.version, dir, pkg };
}

/** The file of an export of a subject, or null when the subject does not have it. */
export function exportTarget(subject, specifier, conditions = ['svelte', 'default']) {
	const subpath = specifier === PACKAGE ? '.' : `.${specifier.slice(PACKAGE.length)}`;
	const entry = subject.pkg.exports?.[subpath];
	if (!entry) return null;
	const file =
		typeof entry === 'string' ? entry : conditions.map((c) => entry[c]).find((value) => value);
	return file ? join(subject.dir, file) : null;
}
