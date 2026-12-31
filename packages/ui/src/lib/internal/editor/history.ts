import { Selection } from './state/index.js';
import {
	Plugin,
	PluginKey,
	type Command,
	type EditorState,
	type SelectionBookmark,
	type Transaction
} from './state/index.js';
import { Mapping, type Step, type StepMap, type Transform } from './transform/index.js';

/**
 * The undo history. Each branch (undo and redo) is a linked list of items, the last change first,
 * thus a key press adds one item and shares the rest with the state before it. An item always
 * holds a position map, and a step when the change can be undone. An item with a selection
 * starts an event: the changes that one undo reverts.
 *
 * A change with `addToHistory: false` adds an item with a map and no step. An undo then moves the
 * older steps over that map.
 */
class Item {
	constructor(
		/** The map of the change (forward). */
		readonly map: StepMap,
		/** The step that reverts the change. */
		readonly step: Step | undefined,
		/** The selection before the event, on the first item of the event. */
		readonly selection: SelectionBookmark | undefined,
		/** How many items back the inverse of this map is, when there is one. */
		readonly mirrorOffset: number | undefined,
		readonly previous: Item | null
	) {}
}

class Branch {
	constructor(
		readonly last: Item | null,
		readonly eventCount: number
	) {}

	push(map: StepMap, step?: Step, selection?: SelectionBookmark, mirrorOffset?: number): Branch {
		return new Branch(
			new Item(map, step, selection, mirrorOffset, this.last),
			this.eventCount + (selection ? 1 : 0)
		);
	}

	/** Takes the last event off the branch and applies it to a new transaction. */
	popEvent(state: EditorState) {
		if (!this.eventCount) return null;
		// The items of the event, and the maps after it, in the order of the document changes.
		const items: Item[] = [];
		let scan = this.last;
		for (; scan; scan = scan.previous) {
			items.push(scan);
			if (scan.selection) break;
		}
		items.reverse();
		const first = items[0];

		const transform = state.tr;
		let remap: Mapping | undefined;
		let mapFrom = 0;
		const before: StepMap[] = [];
		const after: { map: StepMap; mirrorOffset: number }[] = [];
		let selection = first.selection as SelectionBookmark;
		for (let i = items.length - 1; i >= 0; i--) {
			const { map, step } = items[i];
			if (!step) {
				if (!remap) {
					remap = remapping(items.slice(0, i + 1));
					mapFrom = remap.maps.length;
				}
				mapFrom--;
				before.push(map);
				continue;
			}
			if (remap) {
				before.push(map);
				const mapped = step.map(remap.slice(mapFrom));
				let added: StepMap | undefined;
				if (mapped && transform.maybeStep(mapped).doc) {
					added = transform.mapping.maps[transform.mapping.maps.length - 1];
					after.push({ map: added, mirrorOffset: after.length + before.length });
				}
				mapFrom--;
				if (added) remap.appendMap(added, mapFrom);
			} else {
				transform.maybeStep(step);
			}
			if (i === 0 && remap) selection = selection.map(remap.slice(mapFrom));
		}

		let remaining = new Branch(first.previous, this.eventCount - 1);
		for (let i = before.length - 1; i >= 0; i--) remaining = remaining.push(before[i]);
		for (const { map, mirrorOffset } of after) {
			remaining = remaining.push(map, undefined, undefined, mirrorOffset);
		}
		return { remaining, transform, selection };
	}

	/** Adds the changes of a transform. A step that continues the last one merges with it. */
	addTransform(
		transform: Transform,
		selection: SelectionBookmark | undefined,
		depth: number
	): Branch {
		let last = this.last;
		let eventCount = this.eventCount;
		for (let i = 0; i < transform.steps.length; i++) {
			const step = transform.steps[i].invert(transform.docs[i]);
			const merged = last?.step && !selection ? step.merge(last.step) : null;
			if (last && merged) {
				last = new Item(merged.getMap().invert(), merged, last.selection, undefined, last.previous);
			} else {
				last = new Item(transform.mapping.maps[i], step, selection, undefined, last);
				if (selection) eventCount++;
			}
			selection = undefined;
		}
		const overflow = eventCount - depth;
		return overflow > DEPTH_OVERFLOW
			? cutOffEvents(last, eventCount, overflow)
			: new Branch(last, eventCount);
	}

	addMaps(maps: readonly StepMap[]): Branch {
		if (!this.eventCount) return this;
		return maps.reduce<Branch>((branch, map) => branch.push(map), this);
	}

	static empty = new Branch(null, 0);
}

/** The maps of the items as one mapping, where an undone change and its inverse cancel out. */
function remapping(items: readonly Item[]): Mapping {
	const maps = new Mapping();
	items.forEach(({ map, mirrorOffset }, i) => {
		maps.appendMap(
			map,
			mirrorOffset !== undefined && i - mirrorOffset >= 0 ? i - mirrorOffset : undefined
		);
	});
	return maps;
}

/** Drops the oldest events. It copies the list, thus it runs once for many events. */
function cutOffEvents(last: Item | null, eventCount: number, count: number): Branch {
	const keep: Item[] = [];
	let events = eventCount - count;
	for (let scan = last; scan; scan = scan.previous) {
		keep.push(scan);
		if (scan.selection && --events === 0) break;
	}
	return keep.reduceRight<Branch>(
		(branch, item) => branch.push(item.map, item.step, item.selection, item.mirrorOffset),
		Branch.empty
	);
}

type HistoryState = {
	readonly done: Branch;
	readonly undone: Branch;
	/** The ranges of the last change, to see if the next one continues it. */
	readonly ranges: readonly number[] | null;
	readonly time: number;
	readonly composition: number;
	/** Whether the selection moved with no change after the last change. */
	readonly selectionMoved: boolean;
};

const DEPTH_OVERFLOW = 20;
const DEPTH = 100;
/** The pause that starts a new event, in milliseconds. */
const GROUP_DELAY = 500;

type HistoryMeta = { redo: boolean; state: HistoryState };

const historyKey = new PluginKey<HistoryState>('history');
/** The name of the key in `prosemirror-history`: `closeHistory` of that package works too. */
const closeKey = 'closeHistory$';

/**
 * Makes the change an event of its own: an undo reverts this change and nothing else, also when
 * the user types right before or right after it.
 */
export function ownHistoryEvent(tr: Transaction): Transaction {
	return tr.setMeta(closeKey, 'both');
}

function applyTransaction(
	history: HistoryState,
	state: EditorState,
	tr: Transaction
): HistoryState {
	const own = tr.getMeta(historyKey) as HistoryMeta | undefined;
	if (own) return own.state;
	const close = tr.getMeta(closeKey);
	if (close) history = { ...history, ranges: null, time: 0, composition: -1 };
	const { maps } = tr.mapping;
	const appended = tr.getMeta('appendedTransaction') as Transaction | undefined;
	if (!tr.steps.length) {
		return history.selectionMoved || !tr.selectionSet
			? history
			: { ...history, selectionMoved: true };
	}
	const source = appended?.getMeta(historyKey) as HistoryMeta | undefined;
	if (source) {
		return source.redo
			? {
					...history,
					done: history.done.addTransform(tr, undefined, DEPTH),
					ranges: rangesFor(maps)
				}
			: { ...history, undone: history.undone.addTransform(tr, undefined, DEPTH), ranges: null };
	}
	if (tr.getMeta('addToHistory') !== false && appended?.getMeta('addToHistory') !== false) {
		const composition = tr.getMeta('composition') as number | undefined;
		const newGroup =
			(history.time === 0 && appended?.getMeta(closeKey) !== 'both') ||
			(!appended &&
				// No composition is `undefined` in the transaction, and that is not the same as -1.
				history.composition != composition &&
				(history.time < (tr.time || 0) - GROUP_DELAY || !isAdjacentTo(tr, history.ranges)));
		return {
			done: history.done.addTransform(
				tr,
				newGroup ? state.selection.getBookmark() : undefined,
				DEPTH
			),
			undone: Branch.empty,
			ranges: appended ? mapRanges(history.ranges, tr.mapping) : rangesFor(maps),
			// With no time, the next change starts a new event.
			time: close === 'both' || (appended && !newGroup && !history.time) ? 0 : tr.time,
			composition: composition ?? history.composition,
			selectionMoved: false
		};
	}
	return {
		...history,
		done: history.done.addMaps(maps),
		undone: history.undone.addMaps(maps),
		ranges: mapRanges(history.ranges, tr.mapping)
	};
}

function isAdjacentTo(transform: Transform, ranges: readonly number[] | null): boolean {
	if (!ranges) return false;
	if (!transform.docChanged) return true;
	let adjacent = false;
	transform.mapping.maps[0].forEach((start, end) => {
		for (let i = 0; i < ranges.length; i += 2) {
			if (start <= ranges[i + 1] && end >= ranges[i]) adjacent = true;
		}
	});
	return adjacent;
}

function rangesFor(maps: readonly StepMap[]): number[] {
	const result: number[] = [];
	for (let i = maps.length - 1; i >= 0 && !result.length; i--) {
		maps[i].forEach((_from, _to, from, to) => result.push(from, to));
	}
	return result;
}

function mapRanges(ranges: readonly number[] | null, mapping: Mapping): number[] | null {
	if (!ranges) return null;
	const result: number[] = [];
	for (let i = 0; i < ranges.length; i += 2) {
		const from = mapping.map(ranges[i], 1);
		const to = mapping.map(ranges[i + 1], -1);
		if (from <= to) result.push(from, to);
	}
	return result;
}

/** The selection at the end of the first change, or the selection of the state. */
function selectionFromChanges(state: EditorState, tr: Transaction): Selection {
	for (let i = 0; i < tr.steps.length; i++) {
		let pos = -1;
		tr.mapping.maps[i].forEach((_start, end) => (pos = end));
		const step = tr.steps[i] as Step & { mark?: unknown; to?: number };
		// A step that adds or removes a mark has no range in its map.
		if (pos < 0 && step.mark && step.to !== undefined) pos = step.to;
		if (pos > -1) return Selection.near(state.doc.resolve(pos));
	}
	return state.selection;
}

export function history(): Plugin<HistoryState> {
	return new Plugin<HistoryState>({
		key: historyKey,
		state: {
			init: () => ({
				done: Branch.empty,
				undone: Branch.empty,
				ranges: null,
				time: 0,
				composition: -1,
				selectionMoved: false
			}),
			apply: (tr, value, state) => applyTransaction(value, state, tr)
		},
		props: {
			handleDOMEvents: {
				// The undo of the browser menu, and of a shake on iOS.
				beforeinput(view, event) {
					const { inputType } = event as InputEvent;
					const command =
						inputType === 'historyUndo' ? undo : inputType === 'historyRedo' ? redo : null;
					if (!command || !view.editable) return false;
					event.preventDefault();
					return command(view.state, view.dispatch);
				}
			}
		}
	});
}

function historyCommand(isRedo: boolean): Command {
	return (state, dispatch) => {
		const value = historyKey.getState(state);
		if (!value || !(isRedo ? value.undone : value.done).eventCount) return false;
		if (!dispatch) return true;
		const popped = (isRedo ? value.undone : value.done).popEvent(state);
		if (!popped) return true;
		const { transform, remaining } = popped;
		const selection = popped.selection.resolve(transform.doc);
		const added = (isRedo ? value.done : value.undone).addTransform(
			transform,
			(value.selectionMoved
				? selectionFromChanges(state, transform)
				: state.selection
			).getBookmark(),
			DEPTH
		);
		const next: HistoryState = {
			done: isRedo ? added : remaining,
			undone: isRedo ? remaining : added,
			ranges: null,
			time: 0,
			composition: -1,
			selectionMoved: true
		};
		const meta: HistoryMeta = { redo: isRedo, state: next };
		dispatch(transform.setSelection(selection).setMeta(historyKey, meta).scrollIntoView());
		return true;
	};
}

export const undo = historyCommand(false);
export const redo = historyCommand(true);
