// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import BoundContextTest from './bound-context-test.svelte';

describe('bind:context SSR', () => {
	it('gives the state to the parent in the server HTML', () => {
		const { body } = render(BoundContextTest);
		expect(body).toContain('<p data-testid="some">true</p>');
		expect(body).toContain('<p data-testid="percent">72</p>');
	});
});
