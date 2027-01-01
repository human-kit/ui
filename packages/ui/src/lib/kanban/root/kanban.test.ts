import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	above,
	below,
	byTestId,
	center,
	dragTo,
	firePointer,
	liveRegionText,
	queryTestId,
	startDrag,
	startDragAt,
	wait
} from '../../test-utils/sortable.js';
import type { SortableRootContext } from '../../sortable/root/context.js';
import type { KanbanDragEndDetails, KanbanMoveDetails } from './context.js';
import KanbanTest from './kanban-test.svelte';

function order(): Record<string, string[]> {
	return JSON.parse(byTestId('order').textContent ?? '{}');
}

function columnOrder(): string[] {
	return JSON.parse(byTestId('columns').textContent ?? '[]');
}

/** A point at the right edge of an element, inside it: a drop there lands after it in a row. */
function rightOf(element: Element) {
	const rect = element.getBoundingClientRect();
	return { x: rect.right - 10, y: rect.top + 20 };
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban cards', () => {
	it('reorders the cards of a column, and writes the move into the columns', async () => {
		const moves: KanbanMoveDetails[] = [];
		await render(KanbanTest, { onMove: (details) => moves.push(details) });

		await dragTo(byTestId('card-a'), below(byTestId('card-c')));

		expect(order().todo).toEqual(['b', 'c', 'a']);
		expect(moves).toEqual([
			expect.objectContaining({
				kind: 'card',
				cardId: 'a',
				from: { columnId: 'todo', index: 0 },
				to: { columnId: 'todo', index: 2 },
				reason: 'pointer'
			})
		]);
	});

	it('moves a card to another column', async () => {
		const ends: KanbanDragEndDetails[] = [];
		await render(KanbanTest, { onDragEnd: (details) => ends.push(details) });

		await dragTo(byTestId('card-b'), below(byTestId('card-e')));

		expect(order()).toEqual({ todo: ['a', 'c'], doing: ['d'], done: ['e', 'b'] });
		expect(ends[0]).toMatchObject({
			kind: 'card',
			id: 'b',
			columnId: 'todo',
			outcome: 'drop',
			move: { kind: 'card', to: { columnId: 'done', index: 1 } }
		});
		await expect.poll(liveRegionText).toBe('Bravo dropped. Position 2 of 2 in Done.');
	});

	it('shows the column under a dragged card, and the count of each column', async () => {
		await render(KanbanTest);

		await startDrag(byTestId('card-a'), center(byTestId('list-done')));
		expect(byTestId('column-done').getAttribute('data-over')).toBe('true');
		expect(byTestId('column-done').getAttribute('data-drop-target')).toBe('true');
		expect(byTestId('column-todo').hasAttribute('data-drop-target')).toBe(false);
		firePointer(byTestId('card-a'), 'pointerup', center(byTestId('list-done')));
		await tick();

		expect(byTestId('count-done').textContent).toBe('2');
		expect(byTestId('count-todo').textContent).toBe('2');
	});

	it('moves a card grabbed at its edge to the column that holds most of it', async () => {
		await render(KanbanTest);

		const card = byTestId('card-a');
		const { width } = card.getBoundingClientRect();
		const doing = byTestId('list-doing').getBoundingClientRect();
		const d = byTestId('card-d').getBoundingClientRect();
		// 90% of the card over Doing, with its middle below the middle of Delta. The pointer stays
		// 8 pixels from the left edge of the card, out of the column.
		const corner = { x: doing.left - width * 0.1, y: d.top + d.height * 0.25 };
		await startDragAt(card, { x: 8, y: 20 }, corner);
		expect(corner.x + 8).toBeLessThan(doing.left);
		expect(byTestId('column-doing').getAttribute('data-drop-target')).toBe('true');
		firePointer(card, 'pointerup', { x: corner.x + 8, y: corner.y + 20 });
		await tick();

		expect(order()).toEqual({ todo: ['b', 'c'], doing: ['d', 'a'], done: ['e'] });
	});

	it('starts no column drag from a press on a card, also without a header', async () => {
		await render(KanbanTest, { withHeaders: false });

		await dragTo(byTestId('card-a'), below(byTestId('card-d')));

		expect(columnOrder()).toEqual(['todo', 'doing', 'done']);
		expect(order().doing).toEqual(['d', 'a']);
	});

	it('leaves the columns to your code with controlledColumns', async () => {
		const onMove = vi.fn();
		await render(KanbanTest, { controlledColumns: true, onMove });

		await dragTo(byTestId('card-a'), below(byTestId('card-e')));

		expect(onMove).toHaveBeenCalledTimes(1);
		expect(order().todo).toEqual(['a', 'b', 'c']);
	});
});

describe('Kanban columns', () => {
	it('moves a column by its header, also over the cards of other columns', async () => {
		const moves: KanbanMoveDetails[] = [];
		await render(KanbanTest, { onMove: (details) => moves.push(details) });

		// The pointer ends over the cards of the last column: the board still takes the column.
		await dragTo(byTestId('header-todo'), rightOf(byTestId('card-e')));

		expect(columnOrder()).toEqual(['doing', 'done', 'todo']);
		expect(moves).toEqual([
			expect.objectContaining({
				kind: 'column',
				columnId: 'todo',
				from: { index: 0 },
				to: { index: 2 },
				reason: 'pointer'
			})
		]);
		// The cards stay in their columns.
		expect(order()).toEqual({ todo: ['a', 'b', 'c'], doing: ['d'], done: ['e'] });
	});

	it('gives the cards of a shifted column no shift of the column', async () => {
		await render(KanbanTest);

		const point = rightOf(byTestId('column-doing'));
		await startDrag(byTestId('header-todo'), point);
		expect(
			parseFloat(byTestId('column-doing').style.getPropertyValue('--sortable-shift'))
		).toBeLessThan(0);
		// A custom property inherits: the card writes its own value, thus it stays in its tray.
		const card = byTestId('card-d');
		expect(getComputedStyle(card).getPropertyValue('--sortable-shift').trim()).toBe('0px');
		expect(card.style.getPropertyValue('--sortable-shift')).toBe('0px');
		firePointer(byTestId('header-todo'), 'pointerup', point);
		await tick();
	});

	it('shifts the other columns during a column drag', async () => {
		await render(KanbanTest);

		// The point comes before the drag: the shift moves the column away from it.
		const point = rightOf(byTestId('column-doing'));
		await startDrag(byTestId('header-todo'), point);
		const step = byTestId('column-todo').getBoundingClientRect().width + 16;
		expect(byTestId('column-doing').style.getPropertyValue('--sortable-shift')).toBe(`${-step}px`);
		expect(byTestId('column-done').style.getPropertyValue('--sortable-shift')).toBe('0px');
		firePointer(byTestId('header-todo'), 'pointerup', point);
		await tick();
		expect(columnOrder()).toEqual(['doing', 'todo', 'done']);
	});

	it('names the header after the column, and moves the column with the keyboard', async () => {
		const screen = await render(KanbanTest);

		const header = screen.getByRole('button', { name: 'Move To do' });
		expect(header.element()).toBe(byTestId('header-todo'));
		(header.element() as HTMLElement).focus();
		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('To do picked up. Position 1 of 3 in Sprint.');
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect.poll(liveRegionText).toBe('Position 3 of 3 in Sprint.');
		// The arrows across the board find no other list for a column.
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard(' ');

		await expect.poll(columnOrder).toEqual(['doing', 'done', 'todo']);
		await expect.poll(() => document.activeElement).toBe(byTestId('header-todo'));
	});
});

describe('Kanban keyboard', () => {
	it('moves a card across columns and back with the keyboard, and keeps the focus on it', async () => {
		const moves: KanbanMoveDetails[] = [];
		await render(KanbanTest, { onMove: (details) => moves.push(details) });

		byTestId('card-b').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(byTestId('card-c'));
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(byTestId('card-b'));

		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('Bravo picked up. Position 2 of 3 in To do.');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(liveRegionText).toBe('Position 2 of 2 in Doing.');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(liveRegionText).toBe('Position 2 of 2 in Done.');
		await userEvent.keyboard('{ArrowUp}');
		await userEvent.keyboard(' ');

		await expect.poll(order).toEqual({ todo: ['a', 'c'], doing: ['d'], done: ['b', 'e'] });
		await expect.poll(() => document.activeElement).toBe(byTestId('card-b'));
		await expect.poll(liveRegionText).toBe('Bravo dropped. Position 1 of 2 in Done.');

		// Back to the first column, at its end.
		await userEvent.keyboard(' {ArrowLeft}{ArrowLeft}{End} ');
		await expect.poll(order).toEqual({ todo: ['a', 'c', 'b'], doing: ['d'], done: ['e'] });
		await expect.poll(() => document.activeElement).toBe(byTestId('card-b'));
		expect(moves.map((move) => move.reason)).toEqual(['keyboard', 'keyboard']);
	});

	it('cancels a keyboard drag with Escape', async () => {
		await render(KanbanTest);

		byTestId('card-a').focus();
		await userEvent.keyboard(' {ArrowRight}{Escape}');

		await expect.poll(liveRegionText).toBe('Move of Alpha cancelled. Position 1 of 3 in To do.');
		expect(order().todo).toEqual(['a', 'b', 'c']);
		expect(document.activeElement).toBe(byTestId('card-a'));
	});
});

describe('Kanban constraints', () => {
	it('shows a full column, and refuses a card there (WIP limit)', async () => {
		await render(KanbanTest);

		expect(byTestId('column-doing').hasAttribute('data-full')).toBe(false);
		await dragTo(byTestId('card-a'), below(byTestId('card-d')));
		expect(order().doing).toEqual(['d', 'a']);
		await expect.poll(() => byTestId('column-doing').getAttribute('data-full')).toBe('true');
		expect(byTestId('list-doing').getAttribute('data-full')).toBe('true');
		expect(byTestId('count-doing').textContent).toBe('2/2 full');

		// The pointer over the full column: no target, and the release cancels.
		await startDrag(byTestId('card-b'), center(byTestId('list-doing')));
		expect(byTestId('column-doing').getAttribute('data-over')).toBe('true');
		expect(byTestId('column-doing').hasAttribute('data-drop-target')).toBe(false);
		firePointer(byTestId('card-b'), 'pointerup', center(byTestId('list-doing')));
		await tick();
		expect(order().doing).toEqual(['d', 'a']);
		expect(order().todo).toEqual(['b', 'c']);

		// The keyboard skips the full column.
		byTestId('card-b').focus();
		await userEvent.keyboard(' {ArrowRight}');
		await expect.poll(liveRegionText).toBe('Position 1 of 2 in Done.');
		await userEvent.keyboard('{Escape}');
	});

	it('locks a column: its cards and the column do not move, and it takes no card', async () => {
		const onMove = vi.fn();
		await render(KanbanTest, {
			onMove,
			columns: [
				{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Alpha' }] },
				{ id: 'done', title: 'Done', locked: true, cards: [{ id: 'e', title: 'Echo' }] }
			]
		});

		expect(byTestId('column-done').getAttribute('data-locked')).toBe('true');
		expect(byTestId('header-done').getAttribute('aria-disabled')).toBe('true');
		expect(byTestId('card-e').getAttribute('data-disabled')).toBe('true');

		await dragTo(byTestId('card-a'), center(byTestId('list-done')));
		await dragTo(byTestId('card-e'), center(byTestId('list-todo')));
		await dragTo(byTestId('header-done'), center(byTestId('header-todo')));

		expect(onMove).not.toHaveBeenCalled();
		expect(order()).toEqual({ todo: ['a'], done: ['e'] });
		expect(columnOrder()).toEqual(['todo', 'done']);
	});

	it('lets another column move past a locked one, which does not move itself', async () => {
		await render(KanbanTest, {
			columns: [
				{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Alpha' }] },
				{ id: 'doing', title: 'Doing', locked: true, cards: [{ id: 'd', title: 'Delta' }] },
				{ id: 'done', title: 'Done', cards: [{ id: 'e', title: 'Echo' }] }
			]
		});

		await dragTo(byTestId('header-todo'), rightOf(byTestId('column-done')));

		expect(columnOrder()).toEqual(['doing', 'done', 'todo']);
	});

	it('takes only the card types of accepts', async () => {
		await render(KanbanTest, {
			columns: [
				{
					id: 'todo',
					title: 'To do',
					cards: [
						{ id: 'a', title: 'Alpha', type: 'task' },
						{ id: 'z', title: 'Zulu', type: 'bug' }
					]
				},
				{ id: 'bugs', title: 'Bugs', accepts: ['bug'], cards: [] }
			]
		});

		await dragTo(byTestId('card-a'), center(byTestId('list-bugs')));
		expect(order().bugs).toEqual([]);
		await dragTo(byTestId('card-z'), center(byTestId('list-bugs')));
		expect(order().bugs).toEqual(['z']);
	});
});

describe('Kanban move targets', () => {
	it('moves a card to another column from its menu', async () => {
		const moves: KanbanMoveDetails[] = [];
		const screen = await render(KanbanTest, {
			withMenus: true,
			onMove: (details) => moves.push(details)
		});

		await userEvent.click(screen.getByRole('button', { name: 'Move options for Charlie' }));
		const items = screen.getByRole('menuitem');
		await expect.element(items.first()).toBeVisible();
		expect(items.all().map((item) => item.element().textContent)).toEqual([
			'Move up',
			'Move down',
			'Move to top',
			'Move to bottom',
			'Move to Doing',
			'Move to Done'
		]);
		await userEvent.click(screen.getByRole('menuitem', { name: 'Move to Doing' }));

		await expect.poll(order).toEqual({ todo: ['a', 'b'], doing: ['d', 'c'], done: ['e'] });
		expect(moves[0]).toMatchObject({ kind: 'card', cardId: 'c', reason: 'menu' });
		await expect.poll(() => document.activeElement).toBe(byTestId('card-c'));

		// Doing is full now: its target is disabled for a different card.
		await userEvent.click(screen.getByRole('button', { name: 'Move options for Alpha' }));
		await expect
			.element(screen.getByRole('menuitem', { name: 'Move to Doing' }))
			.toHaveAttribute('aria-disabled', 'true');
		await userEvent.keyboard('{Escape}');
	});
});

describe('Kanban overlay', () => {
	it('tells a card from a column in its render state', async () => {
		await render(KanbanTest, { withOverlay: true });

		await startDrag(byTestId('card-b'), center(byTestId('list-done')));
		expect(byTestId('overlay-content').textContent).toBe('card:b:todo');
		expect(byTestId('overlay-content').getAttribute('data-can-drop')).toBe('true');
		firePointer(byTestId('card-b'), 'pointerup', center(byTestId('list-done')));
		await tick();
		expect(queryTestId('overlay')).toBeNull();

		const point = rightOf(byTestId('column-done'));
		await startDrag(byTestId('header-doing'), point);
		expect(byTestId('overlay-content').textContent).toBe('column:doing:doing');
		firePointer(byTestId('header-doing'), 'pointerup', point);
		await tick();
		expect(columnOrder()).toEqual(['todo', 'done', 'doing']);
	});
});

describe('Kanban drop rect and measure', () => {
	it('gives the rect of the overlay in onDragEnd', async () => {
		const ends: KanbanDragEndDetails[] = [];
		let overlayInCallback: DOMRect | undefined;
		await render(KanbanTest, {
			withOverlay: true,
			onDragEnd: (details) => {
				ends.push(details);
				overlayInCallback = queryTestId('overlay')?.getBoundingClientRect();
			}
		});

		await dragTo(byTestId('card-b'), below(byTestId('card-e')));

		expect(ends[0]).toMatchObject({ kind: 'card', id: 'b', outcome: 'drop' });
		expect(ends[0].dropRect).toBeInstanceOf(DOMRect);
		expect(ends[0].dropRect?.toJSON()).toEqual(overlayInCallback?.toJSON());
	});

	it('finds the target at the place of a card that still runs an animation', async () => {
		await render(KanbanTest);

		const c = byTestId('card-c').getBoundingClientRect();
		// A settle animation of the card, from a place far below.
		const animation = byTestId('card-c').animate(
			[{ transform: 'translateY(150px)' }, { transform: 'none' }],
			{ duration: 10_000 }
		);
		animation.pause();
		animation.currentTime = 0;

		const point = { x: c.left + c.width / 2, y: c.top + c.height * 0.75 };
		await dragTo(byTestId('card-a'), point);
		animation.cancel();

		expect(order().todo).toEqual(['b', 'c', 'a']);
	});
});

describe('Kanban touch and scroll', () => {
	it('picks up a card after a long press of a finger', async () => {
		const onDragStart = vi.fn();
		await render(KanbanTest, { onDragStart, touchDelay: 100 });

		const card = byTestId('card-a');
		const start = center(card);
		firePointer(card, 'pointerdown', start, { pointerType: 'touch' });
		await wait(150);
		expect(onDragStart).toHaveBeenCalledWith(
			expect.objectContaining({ kind: 'card', id: 'a', columnId: 'todo', reason: 'pointer' })
		);
		const target = below(byTestId('card-d'));
		firePointer(card, 'pointermove', target, { pointerType: 'touch' });
		firePointer(card, 'pointerup', target, { pointerType: 'touch' });
		await tick();
		expect(order().doing).toEqual(['d', 'a']);
	});

	it('scrolls the header with a swipe of a finger, without a column drag', async () => {
		const onDragStart = vi.fn();
		await render(KanbanTest, { onDragStart, touchDelay: 100 });

		const header = byTestId('header-todo');
		expect(header.getAttribute('style') ?? '').not.toContain('touch-action: none');
		const start = center(header);
		firePointer(header, 'pointerdown', start, { pointerType: 'touch' });
		firePointer(header, 'pointermove', { x: start.x + 40, y: start.y }, { pointerType: 'touch' });
		await wait(150);
		firePointer(header, 'pointerup', { x: start.x + 40, y: start.y }, { pointerType: 'touch' });

		expect(onDragStart).not.toHaveBeenCalled();
	});

	it('scrolls the board near its edge during a card drag', async () => {
		await render(KanbanTest, { boardWidth: 300 });

		const board = byTestId('board');
		expect(board.scrollLeft).toBe(0);
		const rect = board.getBoundingClientRect();
		await startDrag(byTestId('card-a'), { x: rect.right - 4, y: rect.top + 60 });
		await expect.poll(() => board.scrollLeft, { timeout: 2000 }).toBeGreaterThan(50);
		firePointer(byTestId('card-a'), 'pointerup', { x: rect.right - 4, y: rect.top + 60 });
		await tick();
	});
});

describe('Kanban accessibility', () => {
	it('is a list of columns, each with a list of cards', async () => {
		const screen = await render(KanbanTest);

		expect(screen.getByRole('list', { name: 'Sprint' }).element()).toBe(byTestId('board'));
		expect(screen.getByRole('list', { name: 'To do' }).element()).toBe(byTestId('list-todo'));
		expect(screen.getByRole('list', { name: 'Doing' }).element()).toBe(byTestId('list-doing'));
		// The board is one tab stop, and each card list is one more.
		const stops = [...document.querySelectorAll('[tabindex="0"]')].map(
			(node) => (node as HTMLElement).dataset.testid
		);
		expect(stops).toEqual(['header-todo', 'card-a', 'card-d', 'card-e']);
	});

	it('has no axe violation, with menus, and during a drag', async () => {
		const screen = await render(KanbanTest, { withMenus: true, withOverlay: true });

		expect(await axeViolations()).toBe('');
		await startDrag(byTestId('card-a'), above(byTestId('card-e')));
		expect(await axeViolations()).toBe('');
		firePointer(byTestId('card-a'), 'pointerup', above(byTestId('card-e')));
		await tick();
		await userEvent.click(screen.getByRole('button', { name: 'Move options for Bravo' }));
		await expect.element(screen.getByRole('menu')).toBeVisible();
		expect(await axeViolations()).toBe('');
	});

	it('gives the Sortable context, for a composition of your own', async () => {
		let ctx: SortableRootContext | undefined;
		await render(KanbanTest, { onContext: (context) => (ctx = context) });
		await tick();
		if (!ctx) throw new Error('No context');

		expect(ctx.moveItem('a', { listId: 'done', index: 0 }, 'keyboard')).toBe(true);
		await expect.poll(order).toEqual({ todo: ['b', 'c'], doing: ['d'], done: ['a', 'e'] });
	});
});

describe('Kanban dropAnimation', () => {
	it('slides a card and a column after a drop, only with the prop', async () => {
		const sliding = () =>
			Array.from(
				document.querySelectorAll<HTMLElement>('[data-testid^="card-"], [data-testid^="column-"]')
			).filter((node) => node.getAnimations().length > 0);

		const off = await render(KanbanTest);
		await dragTo(byTestId('card-a'), center(byTestId('list-done')));
		expect(order().done).toContain('a');
		expect(sliding()).toEqual([]);
		off.unmount();

		await render(KanbanTest, { dropAnimation: true });
		await dragTo(byTestId('card-a'), center(byTestId('list-done')));
		await tick();
		expect(sliding().length).toBeGreaterThan(0);
	});

	// A card inside a column that moves has the same difference as its column: it must not
	// slide that distance twice.
	it.each([false, true])(
		'starts each card where it was before a column drop (overlay: %s)',
		async (withOverlay) => {
			await render(KanbanTest, { dropAnimation: { duration: 4000 }, withOverlay });
			const header = byTestId('header-todo');
			const point = rightOf(byTestId('column-done'));
			await startDrag(header, point);
			const cards = ['a', 'b', 'c', 'd', 'e'];
			const before = Object.fromEntries(
				cards.map((id) => [id, byTestId(`card-${id}`).getBoundingClientRect()])
			);
			firePointer(header, 'pointerup', point);
			await tick();
			await tick();
			expect(columnOrder()).not.toEqual(['todo', 'doing', 'done']);
			// The cards of the dragged column go with their overlay, or with the column.
			for (const id of cards.filter((card) => !(withOverlay && ['a', 'b', 'c'].includes(card)))) {
				const now = byTestId(`card-${id}`).getBoundingClientRect();
				expect(now.left, id).toBeCloseTo(before[id].left, 0);
				expect(now.top, id).toBeCloseTo(before[id].top, 0);
			}
			// A card that moves with its column has no slide of its own.
			const own = byTestId('card-d').getAnimations().length;
			expect(own).toBeLessThanOrEqual(1);
		}
	);
});
