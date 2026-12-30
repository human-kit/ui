/*
 * Demos can share classes through `content/tag-field.ts`. A reader copies one file, thus the code
 * that a page shows has the classes themselves, and not the import.
 */
import { tagField } from '../../content/tag-field.js';

const IMPORT = /^[ \t]*import \{ tagField \} from '(?:\.\.\/)+tag-field\.js';\r?\n/m;

/** True for a demo that gets classes from the shared module. */
export function usesSharedClasses(code: string): boolean {
	return IMPORT.test(code);
}

/** The code of a demo as a reader gets it: the shared classes in place of the names. */
export function writeSharedClasses(code: string): string {
	if (!usesSharedClasses(code)) return code;
	const classes = (name: string) => tagField[name as keyof typeof tagField];
	return (
		code
			.replace(IMPORT, '')
			// A whole attribute, `class={tagField.name}`, gets quotes.
			.replace(/=\{tagField\.(\w+)\}/g, (_, name: string) => `="${classes(name)}"`)
			.replace(/\{tagField\.(\w+)\}/g, (_, name: string) => classes(name))
	);
}
