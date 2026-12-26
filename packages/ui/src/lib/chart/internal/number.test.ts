import { describe, expect, it } from 'vitest';
import { shareFormat } from './number.js';

describe('shareFormat', () => {
	it('gives a small share the decimals that it needs', () => {
		const share = shareFormat('en-US', 1);
		const texts = [1, 0.12345, 0.0012, 0.0004, 0.0000123, 1e-14, 5e-17, 0].map(share);
		expect(texts).toEqual([
			'100%',
			'12.3%',
			'0.1%',
			'0.04%',
			'0.001%',
			'0.000000000001%',
			'0%',
			'0%'
		]);
		expect(shareFormat('de-DE', 1)(0.0004)).toBe(
			new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 }).format(0.0004)
		);
	});
});
