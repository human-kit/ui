// Where and with what a run was made, and which version it measures.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { arch, cpus, platform } from 'node:os';
import { join } from 'node:path';
import { bumpVersion, compareVersions } from '../core/index.mjs';
import { PACKAGE, ROOT } from './paths.mjs';

const require = createRequire(join(ROOT, 'package.json'));
const versionOf = (name) => {
	try {
		return require(`${name}/package.json`).version;
	} catch {
		return null;
	}
};

// The model of the processor is kept for the runners of CI only: history files are public, and
// the computer of a person is not part of them.
export const machine = () => ({
	os: platform(),
	arch: arch(),
	cpu: process.env.CI ? (cpus()[0]?.model.trim() ?? null) : null,
	cores: cpus().length,
	ci: Boolean(process.env.CI)
});

// What can move a deterministic value between two runs of one version.
export const toolchain = () => ({
	node: process.versions.node.split('.')[0],
	zlib: process.versions.zlib,
	svelte: versionOf('svelte'),
	vite: versionOf('vite'),
	playwright: versionOf('playwright')
});

function git(...args) {
	try {
		return execFileSync('git', args, {
			cwd: ROOT,
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		}).trim();
	} catch {
		return null;
	}
}

export const headCommit = () => git('rev-parse', 'HEAD');
export const tagCommit = (version) =>
	git('rev-parse', '--verify', `${PACKAGE}@${version}^{commit}`);
export const sourceTree = () => git('rev-parse', 'HEAD:packages/ui/src');

const LEVELS = ['patch', 'minor', 'major'];

// The highest bump that the pending changesets ask for.
function pendingBump() {
	let level = 0;
	const dir = join(ROOT, '.changeset');
	let files = [];
	try {
		files = readdirSync(dir).filter((file) => file.endsWith('.md') && file !== 'README.md');
	} catch {
		return LEVELS[0];
	}
	for (const file of files) {
		const front = readFileSync(join(dir, file), 'utf8').split('---')[1] ?? '';
		const match = front.match(new RegExp(`['"]${PACKAGE}['"]\\s*:\\s*(patch|minor|major)`));
		if (match) level = Math.max(level, LEVELS.indexOf(match[1]));
	}
	return LEVELS[level];
}

/**
 * The version that a build will be published as. A build from a pull request still has the
 * number of the last release, so the pending changesets say what comes next.
 */
export function releaseVersion(head, base) {
	if (head.source === 'npm' || compareVersions(head.version, base.version) > 0) return head.version;
	return bumpVersion(base.version, pendingBump());
}
