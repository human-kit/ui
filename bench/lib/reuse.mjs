// A demo built from the same files gives the same bytes. Between two releases most components
// do not change, so their weight and DOM are measured once.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DEMOS } from './paths.mjs';
import { libraryImports } from './stub-plugin.mjs';
import { exportTarget } from './subject.mjs';

const KEPT = 3;

export function createReuse() {
	const seen = new Map();
	const hashes = new Map();

	const hashOf = (file) => {
		if (!hashes.has(file)) {
			let content = null;
			try {
				content = readFileSync(file);
			} catch {
				// The file is not in this subject.
			}
			hashes.set(file, content && createHash('sha256').update(content).digest('base64'));
		}
		return hashes.get(file);
	};

	// Everything that can change what the bundler makes of those files.
	const fingerprint = (subject, name, files) => {
		const source = readFileSync(join(DEMOS, `${name}.svelte`), 'utf8');
		const entries = libraryImports(source).map(({ spec }) => {
			const target = exportTarget(subject, spec);
			return target && relative(subject.dir, target);
		});
		return JSON.stringify([
			subject.pkg.imports ?? null,
			subject.pkg.sideEffects ?? null,
			entries,
			files.map((file) => [file, hashOf(join(subject.dir, file))])
		]);
	};

	return {
		find(subject, name) {
			return seen.get(name)?.find((item) => fingerprint(subject, name, item.files) === item.print)
				?.result;
		},
		keep(subject, name, files, result) {
			const items = seen.get(name) ?? [];
			items.unshift({ files, print: fingerprint(subject, name, files), result });
			seen.set(name, items.slice(0, KEPT));
		}
	};
}
