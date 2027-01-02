// The net weight of a component is the weight of its demo minus the weight of the same demo
// with the library swapped for stubs. Whatever the markup of the demo costs (runtime for
// `{#each}`, snippets, attributes, its data) is in both builds and cancels out.
//
// This file resolves every import of the library made by a demo to a module generated from the
// source of the demo, with exactly the names that it imports:
//   - used as a namespace (`Accordion.Root`)  -> an object with one stub per member used
//   - used as a tag (`<Separator />`)         -> the stub component
//   - anything else (a hook, a scale)         -> the inert value

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH, DEMOS, PACKAGE, slashes } from './paths.mjs';

const PREFIX = '\0bench-stub:';
const escape = (text) => text.replace(/[$.]/g, '\\$&');

export const isLibrary = (id) => id === PACKAGE || id.startsWith(`${PACKAGE}/`);

/** The named imports of the library in the source of a demo: [{ spec, imported, local }]. */
export function libraryImports(source) {
	const found = [];
	for (const match of source.matchAll(/import\s+([^'"]+?)\s+from\s+['"]([^'"]+)['"]/g)) {
		const [, clause, spec] = match;
		if (!isLibrary(spec)) continue;
		const braces = clause.trim().match(/^\{([^}]*)\}$/);
		if (!braces) throw new Error(`a demo imports the library by name only, not "${clause}"`);
		for (const item of braces[1].split(',')) {
			const [imported, local = imported] = item.trim().split(/\s+as\s+/);
			if (imported) found.push({ spec, imported, local });
		}
	}
	return found;
}

/** The members of a namespace that a demo uses, such as `Root` in `Accordion.Root`. */
export function membersOf(source, local) {
	const pattern = new RegExp(`(?<![\\w$.])${escape(local)}\\.([A-Za-z_$][\\w$]*)`, 'g');
	return [...new Set([...source.matchAll(pattern)].map((match) => match[1]))].sort();
}

function stubModule(source, spec) {
	const stub = JSON.stringify(slashes(join(BENCH, 'lib', 'stubs', 'Stub.svelte')));
	const inert = JSON.stringify(slashes(join(BENCH, 'lib', 'stubs', 'inert.js')));
	const lines = [`import Stub from ${stub};`, `import { inert } from ${inert};`];
	for (const { imported, local } of libraryImports(source).filter((i) => i.spec === spec)) {
		const members = membersOf(source, local);
		const tag = new RegExp(`<${escape(local)}[\\s/>]`).test(source);
		if (members.length) {
			const body = members.map((member) => `${member}: Stub`).join(', ');
			lines.push(`export const ${imported} = { ${body} };`);
		} else lines.push(`export const ${imported} = ${tag ? 'Stub' : 'inert'};`);
	}
	return `${lines.join('\n')}\n`;
}

export function stubPlugin() {
	const demos = slashes(DEMOS);
	// The ids are numbered: one that contains the path of a `.svelte` file would be compiled.
	const modules = [];
	return {
		name: 'bench-stub',
		enforce: 'pre',
		resolveId(id, importer) {
			if (!importer || !isLibrary(id)) return null;
			const from = slashes(importer).replace(/\?.*$/, '');
			if (!from.startsWith(demos)) return null;
			let index = modules.findIndex((m) => m.spec === id && m.importer === from);
			if (index === -1) index = modules.push({ spec: id, importer: from }) - 1;
			return `${PREFIX}${index}.js`;
		},
		load(id) {
			if (!id.startsWith(PREFIX)) return null;
			const { spec, importer } = modules[Number(id.slice(PREFIX.length, -3))];
			return stubModule(readFileSync(importer, 'utf8'), spec);
		}
	};
}
