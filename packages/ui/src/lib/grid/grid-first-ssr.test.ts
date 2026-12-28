// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Test from './grid-first-test.svelte';

describe('Grid first HTML', () => {
	const { body } = render(Test);

	it('has the content of the snippets, with the context of the application', () => {
		expect(body).toContain('<strong');
		expect(body).toContain('Pear &lt;b></strong>kg');
		expect(body).toContain('data-on="true">Fig');
		expect(body).toContain('<i>Name</i>');
		expect(body).toContain('data-label');
		expect(body).toContain('3 units');
	});

	it('has the classes and the attributes of the rows, the sections and the columns', () => {
		expect(body).toMatch(/title="Fig"[^>]*class="hkg-first-r many full"[^>]*--tone: red/);
		expect(body).toContain('data-selected="true"');
		expect(body).toMatch(/aria-expanded="true"[^>]*class="hkg-first-r is-group"/);
		expect(body).toMatch(/class="hkg-f wide-pad"[^>]*data-pinned="left" data-pin-edge="true"/);
		expect(body).toContain('aria-sort="none"');
		expect(body).toContain('position:sticky;inset-inline-start:40px');
	});

	it('has the class that a column gives for each row', () => {
		expect(body.match(/class="hkg-f high top"/g)).toHaveLength(1);
	});

	it('has no marks of hydration inside the grid', () => {
		const grid = body.slice(body.indexOf('role="grid"'), body.lastIndexOf('</div></div></div>'));
		expect(grid).not.toContain('<!--');
	});
});
