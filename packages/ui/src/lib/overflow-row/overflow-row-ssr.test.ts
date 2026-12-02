// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import OverflowRowTest from './overflow-row-test.svelte';

describe('OverflowRow SSR', () => {
	it('writes a hidden chip for each count and the script that picks one', () => {
		const { body } = render(OverflowRowTest, { props: { width: 90 } });

		expect(body.match(/<span data-overflow-preview/g)?.length).toBe(5);
		expect(body.match(/<script>/g)?.length).toBe(1);
		expect(body).toContain('document.currentScript,0)');
		// The server cannot measure: nothing claims a measure yet.
		expect(body).not.toMatch(/data-measured=/);
	});

	it('writes the reserve into the script', () => {
		const { body } = render(OverflowRowTest, { props: { width: 90, reserve: 26 } });
		expect(body).toContain('document.currentScript,26)');
	});

	it('writes no chips and no script without an overflow snippet', () => {
		const { body } = render(OverflowRowTest, { props: { withOverflow: false } });

		expect(body).not.toContain('<span data-overflow-preview');
		expect(body).not.toContain('<script>');
	});
});
