// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import SortableTest from './sortable-test.svelte';

function getTag(source: string, marker: string) {
	const markerIndex = source.indexOf(marker);
	if (markerIndex === -1) return '';
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);
	if (tagStart === -1 || tagEnd === -1) return '';
	return source.slice(tagStart, tagEnd + 1);
}

describe('Sortable SSR', () => {
	it('renders the lists, the items and the instructions before hydration', () => {
		const { body } = render(SortableTest);

		const list = getTag(body, 'data-testid="list-first"');
		expect(list).toContain('role="list"');
		expect(list).toContain('aria-label="Fruits"');
		expect(list).toContain('data-orientation="vertical"');
		const first = getTag(body, 'data-testid="item-a"');
		expect(first).toContain('role="listitem"');
		expect(first).toContain('tabindex="0"');
		expect(first).toContain('aria-roledescription="sortable item"');
		expect(getTag(body, 'data-testid="item-b"')).toContain('tabindex="-1"');
		expect(body).toContain('Press Space or Enter to pick up the item.');
		expect(body).not.toContain('data-sortable-drop-indicator');
		expect(body).not.toContain('data-sortable-overlay');
	});

	it('renders the handles before hydration', () => {
		const { body } = render(SortableTest, { props: { withHandle: true, withOverlay: true } });

		const handle = getTag(body, 'data-testid="handle-a"');
		expect(handle).toContain('role="button"');
		expect(handle).toContain('aria-label="Move Apple"');
		expect(handle).toContain('touch-action: none');
	});

	it('reports nothing while rendering', () => {
		const calls: unknown[] = [];
		render(SortableTest, {
			props: {
				onMove: (details: unknown) => calls.push(details),
				onDragStart: (details: unknown) => calls.push(details)
			}
		});
		expect(calls).toEqual([]);
	});
});
