// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import SortableTest from './sortable-test.svelte';
import SortableItemTest from '../item/sortable-item-test.svelte';
import type { SortableRootContext } from './context.js';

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
		// The handle is the tab stop before hydration, and the item is not focusable.
		expect(handle).toContain('tabindex="0"');
		expect(getTag(body, 'data-testid="handle-b"')).toContain('tabindex="-1"');
		const item = getTag(body, 'data-testid="item-a"');
		expect(item).not.toContain('tabindex');
		expect(item).not.toContain('aria-roledescription');
		expect(body.match(/tabindex="0"/g)).toHaveLength(2);
	});

	it('renders the state of a horizontal, full, empty or disabled list', () => {
		const { body } = render(SortableTest, {
			props: {
				orientation: 'horizontal',
				dir: 'rtl',
				second: [],
				secondDisabled: true,
				first: [
					{ id: 'a', label: 'Apple' },
					{ id: 'b', label: 'Banana', disabled: true }
				],
				secondMaxItems: 0
			}
		});

		expect(getTag(body, 'data-testid="list-first"')).toContain('data-orientation="horizontal"');
		const second = getTag(body, 'data-testid="list-second"');
		expect(second).toContain('data-empty');
		expect(second).toContain('data-disabled');
		const disabled = getTag(body, 'data-testid="item-b"');
		expect(disabled).toContain('data-disabled');
		expect(disabled).not.toContain('aria-roledescription');
		expect(disabled).toContain('tabindex="-1"');
	});

	it('renders a disabled root without a tab stop', () => {
		const { body } = render(SortableTest, { props: { disabled: true, withHandle: true } });

		expect(getTag(body, 'data-sortable-root')).toContain('data-disabled');
		expect(getTag(body, 'data-testid="handle-a"')).toContain('aria-disabled="true"');
		expect(getTag(body, 'data-testid="handle-a"')).not.toContain('touch-action');
	});

	it('renders the instructions and the names in the locale', () => {
		const { body } = render(SortableItemTest, { props: { locale: 'es', withOverlay: true } });

		expect(getTag(body, 'data-testid="item-a"')).toContain('aria-roledescription="');
		expect(body).not.toContain('Press Space or Enter to pick up the item.');
		expect(body).toContain('{"dragging":false,"placeholder":false,"focused":false');
	});

	it('applies the drop rules of the lists during the render', () => {
		const probe = (context: SortableRootContext) => [
			context.canDrop('a', 'first'),
			context.canDrop('a', 'second'),
			context.canDrop('x', 'first'),
			context.canDrop('missing', 'first'),
			context.canDrop('a', 'missing'),
			context.getHandleLabel('Apple'),
			context.getHandleLabel(''),
			context.isDisabled,
			context.drag,
			context.isPointerDrag,
			context.itemRoleDescription,
			context.pendingFocusId
		];
		const read = (body: string) =>
			JSON.parse(
				body
					.slice(body.indexOf('data-testid="probe">') + 20, body.indexOf('</output>'))
					.replaceAll('&quot;', '"')
			);

		expect(read(render(SortableTest, { props: { probe } }).body)).toEqual([
			true,
			true,
			true,
			false,
			false,
			'Move Apple',
			'Move',
			false,
			null,
			false,
			'sortable item',
			null
		]);
		// The second list takes only fruits, has no free place, or takes nothing.
		expect(
			read(render(SortableTest, { props: { probe, secondAccepts: ['fruit'] } }).body).slice(0, 3)
		).toEqual([true, false, true]);
		expect(
			read(render(SortableTest, { props: { probe, secondMaxItems: 0 } }).body).slice(0, 2)
		).toEqual([true, false]);
		expect(
			read(render(SortableTest, { props: { probe, secondDisabled: true } }).body).slice(0, 2)
		).toEqual([true, false]);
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
