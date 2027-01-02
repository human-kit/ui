// Where things are in this repository.

import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

export const BENCH = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = resolve(BENCH, '..');
export const DEMOS = join(BENCH, 'demos');
export const HISTORY = join(BENCH, 'history');
export const OUT = join(BENCH, 'out');
export const PACKAGE = '@human-kit/ui';
export const PACKAGE_DIR = join(ROOT, 'packages', 'ui');
// Inside node_modules: every tool of the repository ignores it, and bare imports of an
// unpacked version still find the Svelte of the repository.
export const CACHE = join(ROOT, 'node_modules', '.cache', 'hk-bench');

export const slashes = (path) => path.replaceAll('\\', '/');

/** An error message without the paths of the machine: messages are stored and published. */
export function clean(error) {
	let text = String(error?.message ?? error);
	for (const [path, name] of [
		[CACHE, '<cache>'],
		[ROOT, '<repo>'],
		[homedir(), '<home>']
	]) {
		for (const form of [path, slashes(path)]) text = text.replaceAll(form, name);
	}
	// Colour codes of the build tools.
	return stripVTControlCharacters(text).split('\n').slice(0, 3).join(' ').slice(0, 300);
}
