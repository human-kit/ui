/**
 * The order and the pins of the columns of one grid, for the modules that change them: menus, column moves
 * and header groups. They share one value, so each one sees the changes of the others.
 */
import type { ColumnDef, GridOptions, PluginHost } from '../core.js';

export type Side = 'left' | 'right' | null;
type Column = ColumnDef<never> & { movable?: boolean };

/** One thing that moves as a whole: a column, or all the columns of a header group. */
export type Block = {
	/** The id of the column or of the group. */
	id: string;
	/** `true` for a header group. */
	group: boolean;
	columns: Column[];
	side: Side;
	locked: boolean;
};

export type Arrangement = ReturnType<typeof make>;

const made = new WeakMap<object, Arrangement>();

export function arrangementOf<T>(host: PluginHost<T>): Arrangement {
	let found = made.get(host);
	if (!found) made.set(host, (found = make(host)));
	return found;
}

function make<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & { columnMoving?: unknown };
	let order: readonly string[] | undefined = o().columnOrder;
	let pins = o().columnPins;
	/** The header groups of each column, the outer one first. The module of header groups gives it. */
	let paths: ReadonlyMap<string, readonly string[]> = new Map();
	/** The columns that a person made, each with the column that it stays after. */
	const beside = new Map<string, string>();
	const anchorOf = (id: string): string => {
		const anchor = beside.get(id);
		return anchor === undefined ? id : anchorOf(anchor);
	};

	const columns = () => host.columns() as unknown as Column[];
	const locked = (c: Column) => c.kind === 'selection' || c.movable === false;
	const sideOf = (c: Column): Side => (pins && c.id in pins ? pins[c.id] : c.pin) ?? null;
	const pathOf = (id: string) =>
		paths.get(id) ?? (beside.size ? paths.get(anchorOf(id)) : undefined) ?? [];
	const rankOf = (side: Side) => (side === 'left' ? 0 : side === 'right' ? 2 : 1);

	function ordered<C extends { id: string }>(list: readonly C[]): C[] {
		if (!order) return [...list];
		const rank = new Map(order.map((id, i) => [id, i]));
		// A column that the order does not name stays at the end. One that a person made stays after its
		// anchor: the sort is stable, and `list` already has it there.
		const rankOfId = (id: string): number => {
			const own = rank.get(id);
			if (own !== undefined) return own;
			const anchor = beside.get(id);
			return anchor === undefined ? 1e9 : rankOfId(anchor) + 1e-3;
		};
		return [...list].sort((a, b) => rankOfId(a.id) - rankOfId(b.id));
	}

	/** Puts the columns of each header group together, at the place of the first one. */
	function together<C extends { id: string }>(list: C[], depth = 0): C[] {
		if (!paths.size) return list;
		const blocks = new Map<string, C[]>();
		for (const c of list) {
			const group = pathOf(c.id)[depth];
			const key = group === undefined ? '\u0000' + c.id : group;
			const block = blocks.get(key);
			if (block) block.push(c);
			else blocks.set(key, [c]);
		}
		return [...blocks].flatMap(([key, block]) =>
			key.startsWith('\u0000') ? block : together(block, depth + 1)
		);
	}

	/** The columns with their pins, in the order of the grid: the start side, the middle and the end side. */
	function apply<C extends ColumnDef<never>>(list: readonly C[]): C[] {
		const next = ordered(list).map((c) =>
			pins && c.id in pins ? { ...c, pin: pins[c.id] ?? undefined } : c
		);
		if (!paths.size) return next;
		return ([undefined, 'left', 'right'] as const).flatMap((pin) =>
			together(next.filter((c) => c.pin === pin))
		);
	}

	/** All the columns as the grid shows them, also the hidden ones. */
	const all = () =>
		(['left', null, 'right'] as const).flatMap((side) =>
			together(ordered(columns()).filter((c) => sideOf(c) === side))
		);

	function setOrder(next: readonly string[] | undefined) {
		order = next;
		o().onColumnOrderChange?.([...(next ?? [])]);
	}
	function setPins(next: NonNullable<typeof pins> | undefined) {
		pins = next;
		o().onColumnPinsChange?.({ ...next });
	}

	/** The things that move among each other, together with the one that has this id. */
	function siblings(id: string, group: boolean) {
		const list = all();
		const member = group
			? list.find((c) => pathOf(c.id).includes(id))
			: list.find((c) => c.id === id);
		if (!member) return { list, blocks: [] as Block[], index: -1, depth: 0 };
		const path = pathOf(member.id);
		const depth = group ? path.indexOf(id) : path.length;
		const inside = list.filter((c) => path.slice(0, depth).every((g, k) => pathOf(c.id)[k] === g));
		const blocks: Block[] = [];
		for (const c of inside) {
			const own = pathOf(c.id)[depth];
			const last = blocks[blocks.length - 1];
			if (own !== undefined && last?.group && last.id === own && last.side === sideOf(c)) {
				last.columns.push(c);
				last.locked ||= locked(c);
				continue;
			}
			blocks.push({
				id: own ?? c.id,
				group: own !== undefined,
				columns: [c],
				side: sideOf(c),
				locked: locked(c)
			});
		}
		const index = blocks.findIndex((b) => b.group === group && b.id === id);
		return { list, blocks, index, depth };
	}

	/**
	 * Puts a block before the block `before` of its siblings (or at the end), with this side. A locked column
	 * keeps its place, and the others go around it. `false` when nothing changes.
	 */
	function place(id: string, group: boolean, before: Block | undefined, side?: Side): boolean {
		const { list, blocks, index } = siblings(id, group);
		const moved = blocks[index];
		if (!moved || moved.locked) return false;
		const free = blocks.filter((b) => !b.locked && b !== moved);
		let at = free.length;
		if (before) {
			const from = blocks.findIndex((b) => b.id === before.id && b.group === before.group);
			const next = blocks.slice(from).find((b) => !b.locked && b !== moved);
			if (next) at = free.indexOf(next);
		}
		free.splice(at, 0, moved);
		let k = 0;
		const arranged = blocks.map((b) => (b.locked ? b : free[k++]));
		const to = side === undefined ? moved.side : side;
		if (to === moved.side && arranged.every((b, i) => b === blocks[i])) return false;
		// The siblings are a part of the whole list, at the same places.
		const slots = new Set(blocks.flatMap((b) => b.columns));
		const flat = arranged.flatMap((b) => b.columns);
		let j = 0;
		const ids = list.map((c) => (slots.has(c) ? flat[j++] : c).id);
		setOrder(ids);
		if (to !== moved.side) {
			const next = { ...pins };
			for (const c of moved.columns) next[c.id] = to;
			setPins(next);
		}
		return true;
	}

	/** One step to the start (-1) or to the end (1). A step across the edge of a pinned area changes the pin. */
	function step(id: string, group: boolean, by: 1 | -1): boolean {
		const { blocks, index } = siblings(id, group);
		const moved = blocks[index];
		if (!moved || moved.locked) return false;
		// The step goes over the columns that do not show, and over the locked ones of the same side.
		const shown = new Set(host.geometry.columns.map((c) => c.id));
		const passes = (other: Block) =>
			(other.locked && other.side === moved.side) || !other.columns.some((c) => shown.has(c.id));
		let j = index + by;
		while (blocks[j] && passes(blocks[j])) j += by;
		const other = blocks[j];
		if (!other) return false;
		if (other.side !== moved.side) {
			const side = ([null, 'left', 'right'] as const)[
				rankOf(moved.side) + by === 1 ? 0 : by < 0 ? 1 : 2
			];
			return place(id, group, by < 0 ? undefined : other, side);
		}
		return place(id, group, by < 0 ? other : blocks[j + 1]);
	}

	return {
		/** `true` in a grid with the module of column moves. */
		movable: false,
		beside,
		/** The names that a person gave to the header groups. The module of renames gives them. */
		renamed: new Map<string, string>(),
		/** The titles of the header groups. The module of header groups gives them. */
		titles: new Map<string, string>() as ReadonlyMap<string, string>,
		get order() {
			return order;
		},
		get pins() {
			return pins;
		},
		get paths() {
			return paths;
		},
		set paths(next) {
			paths = next;
		},
		sideOf,
		locked,
		pathOf,
		ordered,
		together,
		apply,
		all,
		setOrder,
		setPins,
		siblings,
		place,
		step,
		reset() {
			setOrder(undefined);
			setPins(undefined);
		},
		/** New props. `true` when the columns must move. */
		update(changed: object): boolean {
			const next = changed as Partial<GridOptions<T>>;
			if ('columnOrder' in next) order = next.columnOrder;
			if ('columnPins' in next) pins = next.columnPins;
			return 'columnOrder' in next || 'columnPins' in next;
		}
	};
}
