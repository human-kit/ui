/**
 * What `gen-api.mjs` and `gen-chart-api.mjs` share: each of them makes the content of some
 * `api.json` files, and this file writes them, or compares them with the files in the repository.
 *
 *   node scripts/gen-api.mjs            write the files
 *   node scripts/gen-api.mjs --check    write nothing, and exit 1 if a file is not up to date
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** A path from the root of the repository, with `/` on each system, as TypeScript writes it. */
export const pathOf = (...names) => resolve(root, ...names).replaceAll('\\', '/');
/** A path as a message shows it. */
export const shortPath = (file) => relative(root, file).replaceAll('\\', '/');

export const library = pathOf('packages/ui/src/lib');
export const content = pathOf('docs/src/content');

const check = process.argv.includes('--check');

/** A file of the repository, with the same line ends on each system. */
export const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

export const apiFile = (page) => pathOf(content, page, 'api.json');

/** The first line that is different, with its number. */
function firstDifference(before, after) {
	const old = before.split('\n');
	const line = after.split('\n').findIndex((text, index) => text !== old[index]);
	const at = line === -1 ? after.split('\n').length : line;
	return [at + 1, old[at]?.trim() ?? '', after.split('\n')[at]?.trim() ?? ''];
}

/** Writes the `api.json` of each page, or checks them all. `apis` has the page and its content. */
export function saveApis(apis) {
	const stale = [];
	for (const [page, api] of apis) {
		const file = apiFile(page);
		const before = existsSync(file) ? read(file) : '';
		const after = JSON.stringify(api, null, '\t') + '\n';
		if (before === after) continue;
		if (!check) writeFileSync(file, after);
		const [line, old, text] = firstDifference(before, after);
		stale.push(`${shortPath(file)}:${line}\n  - ${old}\n  + ${text}`);
	}

	const parts = apis.flatMap(([, api]) => api.parts);
	const props = parts.reduce((count, part) => count + part.props.length, 0);
	const total = `${apis.length} pages, ${parts.length} parts, ${props} props`;
	if (!stale.length) console.log(`The api.json files are up to date: ${total}.`);
	else if (!check) console.log(`${total}. Changed:\n${stale.join('\n')}`);
	else {
		console.error(stale.join('\n'));
		console.error(
			'\nThese api.json files are not up to date. Run `pnpm run docs:api` and commit the result.'
		);
		process.exit(1);
	}
}
