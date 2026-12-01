// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import TreeVirtualizedTest from './tree-virtualized-test.svelte';
import TreeRenderModeTest from './tree-render-mode-test.svelte';

describe('Tree.Root (virtualized) SSR', () => {
	it('renders only a first window of rows on the server', () => {
		const { body } = render(TreeVirtualizedTest);
		const rows = body.match(/role="treeitem"/g) ?? [];

		expect(rows.length).toBeGreaterThan(0);
		expect(rows.length).toBeLessThanOrEqual(20);
		expect(body).toContain('IVF-001');
		expect(body).not.toContain('IVF-300');
		// The spacer holds the height of every visible node from the first paint.
		expect(body).toContain(`height: ${300 * 24}px`);
	});

	it('lets an item draw its decorations on the visible rows only', () => {
		const { body } = render(TreeRenderModeTest);
		const rows = body.match(/role="treeitem"/g) ?? [];
		const icons = body.match(/data-icon/g) ?? [];

		expect(rows.length).toBe(20);
		expect(icons.length).toBe(rows.length);
	});
});
