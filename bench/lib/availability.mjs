// What a subject has of what a demo needs. A component or an API that a version does not have
// is `absent`: it is never measured as zero.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions } from '../core/index.mjs';
import { components } from '../components.mjs';
import { exportsOf } from './exports.mjs';
import { DEMOS, PACKAGE } from './paths.mjs';
import { libraryImports, membersOf } from './stub-plugin.mjs';
import { exportTarget } from './subject.mjs';

function missingIn(subject, source, cache) {
	for (const { spec, imported, local } of libraryImports(source)) {
		const short = spec.replace(PACKAGE, '.');
		const file = exportTarget(subject, spec);
		if (!file) return `no export ${short}`;
		const names = exportsOf(file, cache);
		if (!names.has(imported)) return `no ${imported} in ${short}`;
		// The parts of a namespace: a build does not fail on a missing one, it leaves `undefined`.
		const namespace = names.get(imported);
		if (!namespace) continue;
		const parts = exportsOf(namespace, cache);
		const member = membersOf(source, local).find((key) => !parts.has(key));
		if (member) return `no ${imported}.${member}`;
	}
	return null;
}

/** Returns a Map of component to the reason why it is absent; present components are not in it. */
export function findAbsent(subject, names) {
	const cache = new Map();
	const absent = new Map();
	for (const name of names) {
		const since = components[name].since;
		if (since && compareVersions(subject.version, since) < 0) {
			absent.set(name, `needs ${since}`);
			continue;
		}
		const reason = missingIn(subject, readFileSync(join(DEMOS, `${name}.svelte`), 'utf8'), cache);
		if (reason) absent.set(name, reason);
	}
	return absent;
}
