import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import { defineConfig } from 'eslint/config';

export default defineConfig(
	{
		ignores: [
			'**/build/**',
			'**/.svelte-kit/**',
			'**/dist/**',
			'**/node_modules/**',
			'**/.vercel/**',
			'bench/out/**'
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
		rules: {
			// New in the recommended set of ESLint 10. The code gives a first value to a variable that
			// each path sets again, and the rule cannot see that a `$derived` reads one later.
			'no-useless-assignment': 'off',
			// Allow intentionally-unused identifiers prefixed with `_` (SSR stubs,
			// API-shape params like `pushDialog(_close)`, etc.) — matches the
			// convention already used across the codebase.
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
			]
		}
	},
	{
		// The values of the editor (attributes, plugin state, JSON) come from the schema and the
		// plugins of the application, and its tree walks start at `this`.
		files: ['packages/ui/src/lib/internal/editor/**', 'packages/ui/src/lib/composer/parity/**'],
		rules: {
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-this-alias': 'off',
			'prefer-const': ['error', { destructuring: 'all' }]
		}
	}
);
