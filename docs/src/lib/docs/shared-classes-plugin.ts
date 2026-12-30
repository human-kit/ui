import { readFile } from 'node:fs/promises';
import { highlight } from '@human-kit/markdown/shiki';
import type { Plugin } from 'vite';
import { usesSharedClasses, writeSharedClasses } from './shared-classes.js';

const PREFIX = '\0demo-shared-classes:';
const SUFFIX = '.highlighted';

/**
 * The `?highlight` import of a demo with shared classes. It goes before `demoHighlight()`, which
 * serves the other demos and shows the file as it is.
 */
export function sharedClassesHighlight(): Plugin {
	return {
		name: 'docs-shared-classes-highlight',
		enforce: 'pre',
		async resolveId(source, importer) {
			if (!source.endsWith('?highlight')) return;
			const file = source.slice(0, -'?highlight'.length);
			const resolved = await this.resolve(file, importer, { skipSelf: true });
			if (!resolved || !usesSharedClasses(await readFile(resolved.id, 'utf-8'))) return;
			return PREFIX + resolved.id + SUFFIX;
		},
		async load(id) {
			if (!id.startsWith(PREFIX)) return;
			const file = id.slice(PREFIX.length, -SUFFIX.length);
			this.addWatchFile(file);
			const code = writeSharedClasses((await readFile(file, 'utf-8')).trim());
			return `export default ${JSON.stringify({ code, html: await highlight(code, 'svelte') })};`;
		}
	};
}
