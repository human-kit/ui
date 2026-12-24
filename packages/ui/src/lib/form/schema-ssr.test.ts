// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { formDataToObject, validateForm, type StandardSchema } from './schema.js';

function data(...entries: [string, string | File][]) {
	const result = new FormData();
	for (const [name, value] of entries) result.append(name, value);
	return result;
}

describe('formDataToObject', () => {
	it('makes objects and lists from the names', () => {
		const file = new File(['a'], 'a.txt');
		expect(
			formDataToObject(
				data(
					['email', 'ada@example.com'],
					['address.city', 'Bogotá'],
					['items[0].sku', 'a'],
					['items[1].sku', 'b'],
					['tags[]', 'one'],
					['colors', 'red'],
					['colors', 'blue'],
					['file', file],
					['empty', new File([], '')]
				)
			)
		).toEqual({
			email: 'ada@example.com',
			address: { city: 'Bogotá' },
			items: [{ sku: 'a' }, { sku: 'b' }],
			tags: ['one'],
			colors: ['red', 'blue'],
			file
		});
	});

	it('does not write to the prototype', () => {
		const result = formDataToObject(
			data(['__proto__.admin', 'yes'], ['constructor.prototype.admin', 'yes'], ['a.__proto__', 'x'])
		);
		expect(result).toEqual({});
		expect(({} as Record<string, unknown>).admin).toBeUndefined();
	});

	it('takes names that do not agree', () => {
		expect(formDataToObject(data(['a', 'x'], ['a.b', 'y']))).toEqual({ a: { b: 'y' } });
	});
});

describe('validateForm', () => {
	const schema: StandardSchema<{ seats: number }> = {
		'~standard': {
			version: 1,
			vendor: 'test',
			validate(value) {
				const seats = Number((value as { seats?: string }).seats);
				return seats > 0
					? { value: { seats } }
					: {
							issues: [
								{ message: 'Too few', path: ['seats'] },
								{ message: 'No stock', path: [{ key: 'items' }, 0, { key: 'sku' }] },
								{ message: 'Closed' }
							]
						};
			}
		}
	};

	it('gives the typed values', async () => {
		const result = await validateForm(schema, data(['seats', '3']));
		expect(result).toEqual({ success: true, values: { seats: 3 }, errors: {} });
	});

	it('gives the errors by name, and the values as the user sent them', async () => {
		const result = await validateForm(schema, data(['seats', '0']));
		expect(result).toEqual({
			success: false,
			values: { seats: '0' },
			errors: { seats: ['Too few'], 'items.0.sku': ['No stock'], '': ['Closed'] }
		});
	});
});
