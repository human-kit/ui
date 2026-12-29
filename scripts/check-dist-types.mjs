#!/usr/bin/env node
// Checks that each module and component of a `svelte-package` output has its `.d.ts` file.
// When TypeScript cannot write one, for example for a return type that it cannot name,
// `svelte-package` only prints a warning and ends well, and the consumer gets no types.
//
// Usage: node scripts/check-dist-types.mjs <dist directory>
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2];
if (!dist) throw new Error('Usage: node scripts/check-dist-types.mjs <dist directory>');

const missing = readdirSync(dist, { recursive: true })
	// The tests are not in the published files.
	.filter((file) => /\.(js|svelte)$/.test(file) && !/\.(test|spec)\./.test(file))
	.map((file) => join(dist, file))
	.filter((file) => !existsSync(file.replace(/\.js$/, '').concat('.d.ts')));

if (missing.length > 0) {
	console.error(`No .d.ts file for:\n${missing.map((file) => `  ${file}`).join('\n')}`);
	console.error('See the warning of `svelte-package` above.');
	process.exit(1);
}
console.log('Each module and component of the package has its types.');
