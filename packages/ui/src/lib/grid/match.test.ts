import { describe, expect, it } from 'vitest';
import { byMatch } from './match.js';

describe('byMatch', () => {
	const names = ['Ciudad', 'Total neto', 'Precio unitario', 'Unidades', 'Cliente'];

	it('gives the names that start with the query first, then word starts, then the rest', () => {
		expect(byMatch(names, 'u', (name) => [name])).toEqual([
			'Unidades',
			'Precio unitario',
			'Ciudad'
		]);
	});

	it('keeps the order for an empty query and looks in each text', () => {
		expect(byMatch(names, '', (name) => [name])).toEqual(names);
		expect(byMatch(['a', 'b'], 'x', (name) => [name, name === 'b' ? 'xi' : ''])).toEqual(['b']);
	});
});
