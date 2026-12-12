import {
	SORTABLE_MOVE_DOWN,
	SORTABLE_MOVE_LEFT,
	SORTABLE_MOVE_RIGHT,
	SORTABLE_MOVE_TO_BOTTOM,
	SORTABLE_MOVE_TO_END,
	SORTABLE_MOVE_TO_LIST,
	SORTABLE_MOVE_TO_START,
	SORTABLE_MOVE_TO_TOP,
	SORTABLE_MOVE_UP,
	localize,
	type LocalizedTable
} from '../../internal/localized-strings.js';
import { isRtl } from '../../internal/rtl.js';
import type { SortableKey, SortablePosition, SortableRootContext } from '../root/context.js';

/**
 * The kind of a move target. `previous`, `next`, `first` and `last` stay in the list of the item.
 * `list` goes to a different list.
 */
export type SortableMoveTargetKind = 'previous' | 'next' | 'first' | 'last' | 'list';

/** One place that an item can move to without a drag, for a menu or a set of buttons. */
export type SortableMoveTarget = {
	/** A stable key, for an `{#each}` block: the kind, or `list:` and the id of the list. */
	key: string;
	kind: SortableMoveTargetKind;
	/** The text in the locale, for example "Move up" or "Move to Done". */
	label: string;
	/** The position after the move. */
	to: SortablePosition;
	/**
	 * Whether the move cannot occur now: the item is at that place already, a list is full, the
	 * item or its list is disabled, or a drag is open.
	 */
	disabled: boolean;
	/** Moves the item to `to`, as a drop does. Returns whether the item moved. */
	move: () => boolean;
};

export type SortableMoveTargetsOptions = {
	/** The locale of the labels. The default is English. */
	locale?: string;
	/** Where a move to a different list puts the item. The default is `end`. */
	listPosition?: 'start' | 'end';
};

const VERTICAL_LABELS: Record<Exclude<SortableMoveTargetKind, 'list'>, LocalizedTable> = {
	previous: SORTABLE_MOVE_UP,
	next: SORTABLE_MOVE_DOWN,
	first: SORTABLE_MOVE_TO_TOP,
	last: SORTABLE_MOVE_TO_BOTTOM
};

/**
 * The places that an item can move to: one step back and forward, the two ends of its list, and
 * each other list that takes the item. A list that is disabled, or whose `accepts` refuses the
 * item, is not in the result. A list that is full is in it, with `disabled`.
 *
 * The result is new at each call. In a `$derived`, it follows the items of each list.
 */
export function getSortableMoveTargets(
	context: SortableRootContext,
	itemId: SortableKey,
	options: SortableMoveTargetsOptions = {}
): SortableMoveTarget[] {
	const { locale, listPosition = 'end' } = options;
	// The order of the document is not reactive: this read makes a `$derived` follow each move.
	void context.moveCount;
	const lists = context.getLists();
	const own = lists.find((list) => list.getItem(itemId));
	const item = own?.getItem(itemId);
	if (!own || !item) return [];

	const items = own.getItems();
	const index = items.indexOf(item);
	const last = items.length - 1;
	const locked = context.isDisabled || own.disabled || item.disabled || context.drag !== null;
	const horizontal = own.orientation === 'horizontal';
	// In a row the labels say the side on the screen, thus they follow the text direction.
	const rtl = horizontal && isRtl(own.element());

	const labelOf = (kind: Exclude<SortableMoveTargetKind, 'list'>) => {
		if (!horizontal) return localize(locale, VERTICAL_LABELS[kind]);
		if (kind === 'first') return localize(locale, SORTABLE_MOVE_TO_START);
		if (kind === 'last') return localize(locale, SORTABLE_MOVE_TO_END);
		const left = (kind === 'previous') !== rtl;
		return localize(locale, left ? SORTABLE_MOVE_LEFT : SORTABLE_MOVE_RIGHT);
	};

	const make = (
		key: string,
		kind: SortableMoveTargetKind,
		label: string,
		to: SortablePosition,
		disabled: boolean
	): SortableMoveTarget => ({
		key,
		kind,
		label,
		to,
		disabled,
		move: () => (disabled ? false : context.moveItem(itemId, to, 'menu'))
	});

	const steps: Array<[Exclude<SortableMoveTargetKind, 'list'>, number]> = [
		['previous', index - 1],
		['next', index + 1],
		['first', 0],
		['last', last]
	];
	const targets = steps.map(([kind, to]) =>
		make(
			kind,
			kind,
			labelOf(kind),
			{ listId: own.id, index: Math.max(0, Math.min(to, last)) },
			locked || to < 0 || to > last || to === index
		)
	);

	for (const list of lists) {
		if (list === own || list.disabled) continue;
		if (!list.accepts({ id: itemId, type: item.type, listId: own.id })) continue;
		const name = list.label() || String(list.id);
		const size = list.getItems().length;
		targets.push(
			make(
				`list:${String(list.id)}`,
				'list',
				localize(locale, SORTABLE_MOVE_TO_LIST, { list: name }),
				{ listId: list.id, index: listPosition === 'start' ? 0 : size },
				locked || !context.canDrop(itemId, list.id)
			)
		);
	}
	return targets;
}
