import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTROLS } from '../test-utils/form-controls.js';

const LIB = join(import.meta.dirname, '..');

/** The folders with a native field that need no reset, and why. */
const NO_VALUE: Record<string, string> = {
	dropzone: 'its file input opens the picker, and the form does not send it',
	field: 'its hidden input sends the value that the page gives, and the page owns it',
	'file-upload': 'a test cannot read its files as text: file-upload.svelte.test.ts resets it',
	primitives: 'the select of `required-select.svelte` only refuses a submit, and has no value'
};

const sources = readdirSync(LIB, { recursive: true, encoding: 'utf8' })
	.map((file) => file.replaceAll('\\', '/'))
	.filter((file) => /\.(svelte|ts)$/.test(file) && !/test|bench/.test(file))
	.map((file) => ({ file, code: readFileSync(join(LIB, file), 'utf8') }));

describe('the reset of a form, in all of the library', () => {
	it('has a case in the table for each component with a native field', () => {
		const folders = new Set(
			sources
				.filter(
					({ file, code }) => file.endsWith('.svelte') && /<(input|select|textarea)\b/.test(code)
				)
				.map(({ file }) => file.split('/')[0])
		);
		const missing = [...folders].filter((folder) => {
			const name = folder.replaceAll('-', '');
			return !NO_VALUE[folder] && !CONTROLS.some((it) => it.toLowerCase().startsWith(name));
		});
		expect(missing, 'add them to CONTROLS in test-utils/form-controls.ts').toEqual([]);
		expect(folders.size).toBeGreaterThan(15);
	});

	it('has one listener, in form-reset.ts', () => {
		const listeners = sources
			.filter(({ code }) => /addEventListener\(\s*'reset'|\bonreset=/.test(code))
			.map(({ file }) => file)
			// The form clears its errors there. It keeps no value of a control.
			.filter((file) => file !== 'form/root/form-state.svelte.ts');
		expect(listeners, 'use onFormReset').toEqual(['primitives/form-reset.ts']);
	});
});
