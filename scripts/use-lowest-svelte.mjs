#!/usr/bin/env node
/**
 * Makes the workspace install the lowest Svelte of the peer range of the package. CI runs the
 * server tests and some browser tests with it. It writes to `pnpm-workspace.yaml`, thus use it
 * only in a checkout that you can discard, then run `pnpm install --no-frozen-lockfile`.
 *
 * Usage: node scripts/use-lowest-svelte.mjs          writes the overrides
 *        node scripts/use-lowest-svelte.mjs --check  fails if a different Svelte is installed
 */
import { execSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ui = join(root, 'packages/ui');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const range = readJson(join(ui, 'package.json')).peerDependencies.svelte;
const version = range.match(/^\^(\d+\.\d+\.\d+)$/)?.[1];
if (!version) throw new Error(`use-lowest-svelte: cannot read the lowest Svelte of "${range}"`);

if (process.argv.includes('--check')) {
	const installed = readJson(join(ui, 'node_modules/svelte/package.json')).version;
	if (installed !== version) {
		console.error(`use-lowest-svelte: Svelte ${installed} is installed, not ${version}.`);
		process.exit(1);
	}
	console.log(`use-lowest-svelte: Svelte ${installed} is installed.`);
} else {
	// The printer that this Svelte came with: with a newer one, the compiler of an old Svelte
	// leaves TypeScript in its output.
	const esrap = execSync(`npm view svelte@${version} dependencies.esrap`, { encoding: 'utf8' })
		.trim()
		.replace(/^\^/, '');
	const workspace = join(root, 'pnpm-workspace.yaml');
	if (/^overrides:/m.test(readFileSync(workspace, 'utf8'))) {
		throw new Error('use-lowest-svelte: add svelte and esrap to the "overrides" that are there.');
	}
	appendFileSync(workspace, `\noverrides:\n  svelte: ${version}\n  esrap: ${esrap}\n`);
	console.log(`use-lowest-svelte: overrides for svelte ${version} and esrap ${esrap}.`);
}
