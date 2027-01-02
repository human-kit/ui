// The names that a module exports, read from its source without running or compiling it. The
// built package is plain ESM: index files that re-export.

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './paths.mjs';

// The parser that the build uses.
const require = createRequire(join(ROOT, 'package.json'));
const parser = createRequire(require.resolve('vite')).resolve('rollup/parseAst');
const { parseAst } = await import(pathToFileURL(parser).href);

const nameOf = (node) => node.name ?? node.value;

const fileOf = (from, specifier) => {
	if (!specifier.startsWith('.')) return null;
	const path = resolve(dirname(from), specifier);
	return existsSync(path) ? path : null;
};

/**
 * A Map of exported name to the file of the namespace behind it, or null when the name is not
 * a namespace.
 */
export function exportsOf(file, cache = new Map()) {
	if (cache.has(file)) return cache.get(file);
	const found = new Map();
	cache.set(file, found);
	if (!file.endsWith('.js')) {
		found.set('default', null);
		return found;
	}
	const { body } = parseAst(readFileSync(file, 'utf8'));
	// What the file imports, for `import * as X` followed by `export { X }`.
	const imports = new Map();
	const fromImport = (specifier, imported) => {
		const target = fileOf(file, specifier);
		if (!target) return null;
		return imported === null ? target : (exportsOf(target, cache).get(imported) ?? null);
	};
	for (const node of body) {
		if (node.type !== 'ImportDeclaration') continue;
		for (const item of node.specifiers) {
			const imported =
				item.type === 'ImportNamespaceSpecifier'
					? null
					: item.type === 'ImportDefaultSpecifier'
						? 'default'
						: nameOf(item.imported);
			imports.set(item.local.name, { specifier: node.source.value, imported });
		}
	}
	for (const node of body) {
		if (node.type === 'ExportAllDeclaration') {
			const target = fileOf(file, node.source.value);
			if (node.exported) found.set(nameOf(node.exported), target);
			else if (target) {
				for (const [name, namespace] of exportsOf(target, cache)) {
					if (name !== 'default') found.set(name, namespace);
				}
			}
		} else if (node.type === 'ExportDefaultDeclaration') {
			found.set('default', null);
		} else if (node.type === 'ExportNamedDeclaration') {
			if (node.declaration) {
				const declarations = node.declaration.declarations ?? [node.declaration];
				for (const item of declarations) found.set(item.id.name, null);
				continue;
			}
			for (const item of node.specifiers) {
				const local = nameOf(item.local);
				const source = node.source
					? { specifier: node.source.value, imported: local }
					: imports.get(local);
				found.set(
					nameOf(item.exported),
					source ? fromImport(source.specifier, source.imported) : null
				);
			}
		}
	}
	return found;
}
