import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import { byTestId, center, firePointer, queryTestId } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

/** A slow tap on the menu button of a card opens the menu: the card does not lift. */

const menu = () => document.querySelector('[role="menu"]');

describe('Kanban card, a slow tap on its menu button', () => {
	it('opens the menu, with synthetic pointers', async () => {
		const onDragStart = vi.fn();
		await render(KanbanTest, { withMenus: true, onDragStart });
		const trigger = byTestId('trigger-a');
		const touch = { pointerType: 'touch', pointerId: 7 };
		firePointer(trigger, 'pointerdown', center(trigger), touch);
		// Longer than the default delay of 250 ms.
		await wait(300);
		expect(byTestId('card-a').hasAttribute('data-dragging')).toBe(false);
		firePointer(trigger, 'pointerup', center(trigger), touch);
		trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
		await tick();
		await expect.poll(menu).not.toBeNull();
		expect(onDragStart).not.toHaveBeenCalled();
		expect(queryTestId('overlay')).toBeNull();
	});

	it.skipIf(server.browser !== 'chromium')('opens the menu, with a real finger', async () => {
		const onDragStart = vi.fn();
		await render(KanbanTest, { withMenus: true, onDragStart });
		const finger = createFinger();
		await finger.down(byTestId('trigger-a'));
		await wait(300);
		await finger.up();
		await expect.poll(menu).not.toBeNull();
		expect(onDragStart).not.toHaveBeenCalled();
	});
});
