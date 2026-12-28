import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import * as svelteParser from 'svelte-eslint-parser';
import { defineConfig } from 'eslint/config';

export default defineConfig(
	{
		ignores: [
			'**/build/**',
			'**/.svelte-kit/**',
			'**/dist/**',
			'**/node_modules/**',
			'**/.vercel/**'
		]
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs['flat/recommended'],
	prettier,
	...svelte.configs['flat/prettier'],
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node
			}
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				parser: ts.parser
			}
		}
	},
	{
		// The parser does not read a `const` type parameter in `generics`. The type of `Grid` needs one, so
		// the lint of this file reads spaces in its place. The positions in the file stay the same.
		files: ['packages/ui/src/lib/grid/grid.svelte'],
		languageOptions: {
			parser: {
				parseForESLint: (code: string, options: object) =>
					svelteParser.parseForESLint(
						code.replace(/^(\s*)const (?=\w+ extends )/m, '$1      '),
						options
					)
			}
		}
	},
	{
		rules: {
			// Allow intentionally-unused identifiers prefixed with `_` (SSR stubs,
			// API-shape params like `pushDialog(_close)`, etc.) — matches the
			// convention already used across the codebase.
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
			]
		}
	}
);
