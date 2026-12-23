// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { ariaKeys, keyLabels, matchesKeys } from '../keys.js';
import { commandScore } from '../rank.js';
import CommandTest from './command-test.svelte';

describe('Command SSR', () => {
	it('writes the rows, and the links', () => {
		const { body } = render(CommandTest, { props: {} });
		expect(body.match(/role="option"/g)).toHaveLength(5);
		expect(body).toMatch(/<a[^>]*href="#profile"/);
		expect(body).toContain('role="combobox"');
	});

	it('writes the first rows of a long list only', () => {
		const items = Array.from({ length: 5000 }, (_, id) => ({ id, label: `Row ${id}` }));
		const { body } = render(CommandTest, { props: { items } });
		expect(body.match(/role="option"/g)).toHaveLength(30);
	});

	it('waits for `load`, and does not write that there are no results', () => {
		const { body } = render(CommandTest, { props: { items: [], load: async () => [] } });
		expect(body).toContain('data-command-loading');
		expect(body).toContain('aria-busy="true"');
		expect(body).not.toContain('data-command-empty');
	});
});

describe('keys', () => {
	const event = (key: string, options: Partial<KeyboardEvent> = {}) =>
		({
			key,
			code: '',
			ctrlKey: false,
			metaKey: false,
			altKey: false,
			shiftKey: false,
			...options
		}) as KeyboardEvent;

	it('takes Control and Command for Mod, and not the two of them', () => {
		expect(matchesKeys(event('k', { ctrlKey: true }), 'Mod+K')).toBe(true);
		expect(matchesKeys(event('k', { metaKey: true }), 'Mod+K')).toBe(true);
		expect(matchesKeys(event('k', { metaKey: true, ctrlKey: true }), 'Mod+K')).toBe(false);
		expect(matchesKeys(event('k'), 'Mod+K')).toBe(false);
		expect(matchesKeys(event('K', { ctrlKey: true, shiftKey: true }), 'Mod+K')).toBe(false);
	});

	it('reads the position of the key on a layout that is not Latin, and with Option', () => {
		expect(matchesKeys(event('л', { ctrlKey: true, code: 'KeyK' }), 'Mod+K')).toBe(true);
		expect(matchesKeys(event('˚', { altKey: true, code: 'KeyK' }), 'Alt+K')).toBe(true);
		// On a Dvorak layout the letter counts, and not the place of the key.
		expect(matchesKeys(event('t', { ctrlKey: true, code: 'KeyK' }), 'Mod+K')).toBe(false);
	});

	it('does not ask for Shift with a symbol', () => {
		expect(matchesKeys(event('?', { shiftKey: true }), '?')).toBe(true);
		expect(matchesKeys(event('/', { ctrlKey: true }), 'Mod+/')).toBe(true);
	});

	it('names the keys as the device does', () => {
		expect(keyLabels('Mod+Shift+p', true)).toEqual(['⇧', '⌘', 'P']);
		expect(keyLabels('Mod+Shift+p', false)).toEqual(['Ctrl', 'Shift', 'P']);
		expect(keyLabels('Alt+ArrowUp', false)).toEqual(['Alt', '↑']);
		expect(ariaKeys('Mod+Shift+p', true)).toBe('Meta+Shift+P');
	});
});

describe('commandScore', () => {
	const score = (label: string, query: string, rest = {}) =>
		commandScore({ id: 1, label, ...rest }, query);

	it('puts the matches in order', () => {
		const order = [
			score('Copy', 'copy'),
			score('Copy link', 'copy'),
			score('Fast copy', 'copy'),
			score('Duplicate', 'copy', { keywords: ['copy'] }),
			score('Photocopy', 'copy'),
			score('Clone', 'copy', { description: 'Makes a copy' }),
			score('Paste', 'copy')
		];
		expect(order).toEqual([...order].sort((a, b) => b - a));
		expect(new Set(order).size).toBe(order.length);
		expect(order.at(-1)).toBe(0);
	});

	it('ignores accents and the letter case, and finds first letters', () => {
		expect(score('Configuración', 'configuracion')).toBeGreaterThan(0.9);
		expect(score('Go to project', 'gp')).toBeGreaterThan(0);
		expect(score('Go to project', 'gx')).toBe(0);
	});
});
