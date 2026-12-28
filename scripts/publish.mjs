// Publishes a packed `@human-kit/ui` to npm.
//
//   node scripts/publish.mjs <package.tgz> [--dry-run]
//
// It uses only Node and npm, because the job that runs it can publish: it must not run
// the code of a dependency. The Release workflow builds and packs in a different job.
//
// A prerelease goes to the dist-tag of its identifier (`1.0.0-beta.5` → `beta`), and a
// stable version goes to `latest`. An old version never takes `latest` from a newer one.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [file, ...flags] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/publish.mjs <package.tgz> [--dry-run]');
const tarball = resolve(file);

const { name, version } = JSON.parse(
	readFileSync(new URL('../packages/ui/package.json', import.meta.url), 'utf8')
);
const packed = JSON.parse(
	execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], { encoding: 'utf8' })
);
if (packed.name !== name || packed.version !== version) {
	throw new Error(
		`The file has ${packed.name}@${packed.version}, and the commit has ${name}@${version}.`
	);
}

const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
if (!response.ok) throw new Error(`npm did not give the versions of ${name}: ${response.status}.`);
const published = await response.json();
if (published.versions[version]) {
	console.log(`${name}@${version} is already on npm.`);
	process.exit(0);
}

const numbers = (text) => text.split('-')[0].split('.').map(Number);
const isOlder = (a, b) => {
	const [left, right] = [numbers(a), numbers(b)];
	const at = left.findIndex((part, index) => part !== right[index]);
	return at !== -1 && left[at] < right[at];
};

const prerelease = version.split('-')[1]?.split('.')[0];
const [major, minor] = numbers(version);
const tag =
	prerelease ??
	(isOlder(version, published['dist-tags'].latest) ? `release-${major}.${minor}` : 'latest');

console.log(`Publishing ${name}@${version} under the dist-tag "${tag}".`);
execFileSync('npm', ['publish', tarball, '--access', 'public', '--tag', tag, ...flags], {
	stdio: 'inherit'
});
