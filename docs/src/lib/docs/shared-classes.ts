/*
 * Demos of one family can share classes through a module in `content/`. A reader copies one file,
 * thus the code that a page shows has the classes themselves, and not the import.
 */
import * as demoClasses from '../../content/demo-classes.js';

/** The objects of classes that a demo can import, by their names. */
const shared: Record<string, Record<string, string>> = { ...demoClasses };

const IMPORT = /^[ \t]*import \{([\w\s,]+)\} from '(?:\.\.\/)+demo-classes\.js';\r?\n/m;

/** True for a demo that gets classes from a shared module. */
export function usesSharedClasses(code: string): boolean {
	return IMPORT.test(code);
}

/** The code of a demo as a reader gets it: the shared classes in place of the names. */
export function writeSharedClasses(code: string): string {
	const names = IMPORT.exec(code)?.[1]
		.split(',')
		.map((name) => name.trim())
		.filter(Boolean);
	if (!names) return code;
	const used = `(${names.join('|')})\\.(\\w+)`;
	const classes = (_: string, object: string, key: string) => shared[object][key];
	return (
		code
			.replace(IMPORT, '')
			// In a template literal of the script.
			.replace(new RegExp(`\\$\\{${used}\\}`, 'g'), classes)
			// A whole attribute, `class={name.key}`, gets quotes.
			.replace(new RegExp(`=\\{${used}\\}`, 'g'), (_, object, key) => `="${shared[object][key]}"`)
			.replace(new RegExp(`\\{${used}\\}`, 'g'), classes)
	);
}
