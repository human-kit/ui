import { browser } from '../internal/environment.js';
import { isModifierOnlyKey } from './input-modality.js';

/**
 * The hover of the rows of a list, and the keyboard.
 *
 * A key press moves the highlight, and the pointer stays where it is. Without this module, the row
 * under the pointer keeps its hover style, and two rows look the same. Worse, a key that scrolls
 * the list puts another row under the still pointer, and the browser then sends the enter events of
 * that row, which took the focus from the row that the key had reached.
 *
 * A list that opens under a still pointer gets the same events.
 *
 * Thus a key press or an open ends the hover, and only a real move or a press of the pointer starts
 * it again. The browser sends no mark with the events of a still pointer, but their position is the
 * last one.
 */
type HoverRow = {
	key: unknown;
	/** Starts the hover of the row again, with the move that did it. */
	start: (event: PointerEvent) => void;
	/** Ends the hover, although the pointer is still on the row. */
	stop: () => void;
};

/** The row under the pointer, with a hover style or not. One pointer has one row. */
let row: HoverRow | null = null;
/** A key press or an open came after the last move of the pointer. */
let isStill = false;
/** The last position. It is `undefined` until the pointer sends its first event on the page. */
let lastX: number | undefined;
let lastY: number | undefined;

/**
 * Whether the pointer moved since its last event. The first event has nothing to compare with: it
 * can come from a list that opened under a pointer at rest, thus it is not a move.
 */
function moved(event: MouseEvent) {
	// Only a pointer event: the mouse event that follows it has the same position in whole pixels,
	// and would read as a move.
	if (!event.type.startsWith('pointer')) return false;
	const hasMoved = lastX !== undefined && (event.clientX !== lastX || event.clientY !== lastY);
	lastX = event.clientX;
	lastY = event.clientY;
	return hasMoved;
}

function handleInput(event: PointerEvent | KeyboardEvent) {
	if ('key' in event) {
		// A modifier alone moves nothing: it is held for a click.
		if (isModifierOnlyKey(event)) return;
		isStill = true;
		row?.stop();
		// A press is deliberate: the row under a still pointer gets the hover before the press acts.
	} else if ((moved(event) || event.type === 'pointerdown') && isStill) {
		isStill = false;
		row?.start(event);
	}
}

// From the load of the module, not from the first row: a key can open a list under a pointer that
// moved before the list had a row.
if (browser) {
	for (const type of ['pointermove', 'pointerdown', 'keydown'] as const) {
		window.addEventListener(type, handleInput, { capture: true, passive: true });
	}
}

/**
 * A list opens, perhaps under the pointer. The row that has the pointer now keeps its hover: it can
 * be the submenu trigger that opens this list.
 */
export function holdHover() {
	// A list that is on the page from the start does not take the first hover of the page.
	if (lastX !== undefined) isStill = true;
}

/**
 * The pointer is on a new row. Returns whether the hover starts now: `false` while the pointer has
 * not moved since the last key press or open. The row then gets its `start` at the next move.
 */
export function enterHoverRow(event: MouseEvent, next: HoverRow): boolean {
	row = next;
	if (moved(event)) isStill = false;
	return !isStill;
}

/** The pointer left the row, or the row left the page. */
export function leaveHoverRow(key: unknown) {
	if (row?.key === key) row = null;
}
