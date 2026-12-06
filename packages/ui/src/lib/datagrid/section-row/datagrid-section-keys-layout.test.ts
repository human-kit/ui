import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import SectionRowTest from './datagrid-section-row-test.svelte';

type Item =
	| { id: string; kind: 'group'; label: string; count: number }
	| { id: string; kind: 'user'; email: string; group: string };

const frame = () =>
	new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const base: Item[] = [
	{ id: 'group-developer', kind: 'group', label: 'Developer', count: 2 },
	{ id: 'danilo', kind: 'user', email: 'danilo@example.com', group: 'Developer' },
	{ id: 'jasper', kind: 'user', email: 'jasper@example.com', group: 'Developer' }
];
// A grouped list paging on: a loading row under the group while the next page comes.
const loading: Item[] = [
	...base,
	{ id: 'group-loading', kind: 'group', label: 'Loading', count: 0 }
];

afterEach(() => {
	vi.restoreAllMocks();
});

describe('a section row coming and going', () => {
	it('neither measures the table again nor rewrites the column width rules', async () => {
		const screen = render(SectionRowTest, { items: base, declareSections: true });
		// Settled: the first measure, and the observer's first report of the container.
		await frame();
		await frame();
		const grid = screen.container.querySelector<HTMLElement>('[role="grid"]')!;
		const style = grid.querySelector<HTMLStyleElement>(':scope > style')!;
		const rules = [...style.sheet!.cssRules].filter(
			(rule): rule is CSSStyleRule => rule instanceof CSSStyleRule
		);

		const measure = vi.spyOn(Element.prototype, 'getBoundingClientRect');
		const write = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
		const ruleStyles = new Set<CSSStyleDeclaration>(rules.map((rule) => rule.style));

		for (const items of [loading, base, loading, base]) {
			await screen.rerender({ items, declareSections: true });
			await frame();
		}

		expect(measure.mock.contexts.filter((element) => element === grid)).toHaveLength(0);
		expect(write.mock.contexts.filter((declaration) => ruleStyles.has(declaration))).toHaveLength(
			0
		);
	});

	it('still keeps the new section out of the rows a select-all picks', async () => {
		const screen = render(SectionRowTest, { items: base, declareSections: true });
		await frame();
		await screen.rerender({ items: loading, declareSections: true });
		await frame();

		screen.container.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!.click();
		await frame();

		const selected = JSON.parse(
			screen.container.querySelector('[data-testid="selected-keys"]')!.textContent ?? '[]'
		);
		expect(selected).toEqual(['danilo', 'jasper']);
	});
});
