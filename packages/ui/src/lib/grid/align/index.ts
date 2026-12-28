/**
 * Grids that move together: they share the horizontal scroll and the widths of the columns with the same id.
 * A grid without this module does not load this file.
 */
import type { PluginHooks, PluginHost } from '../core.js';

type Member = {
	root(): HTMLElement;
	/** Takes the widths of a different grid. */
	take(widths: ReadonlyMap<string, number>): void;
};

export type GridAlignment = {
	/** The prop `aligned` of each grid of the group. */
	<T>(host: PluginHost<T>): PluginHooks<T, object>;
};

/**
 * One group of grids: `const together = gridAlignment()`, and `aligned={together}` on each grid.
 */
export function gridAlignment(): GridAlignment {
	const members = new Set<Member>();
	return <T>(host: PluginHost<T>) => {
		const ac = new AbortController();
		let widths = new Map<string, number>();
		let started = false;
		const columns = () => new Map(host.geometry.columns.map((c) => [c.id, c.w]));
		const me: Member = {
			root: () => host.root,
			take(next) {
				const own = columns();
				for (const [id, width] of next) {
					if (!own.has(id) || Math.abs(own.get(id)! - width) < 0.5) continue;
					widths.set(id, width);
					host.grid.setColumnWidth(id as never, width);
				}
			}
		};
		/** Gives the other grids the widths that changed. */
		function share() {
			if (!members.has(me)) return;
			const now = columns();
			const changed = new Map(
				[...now].filter(([id, width]) => widths.has(id) && widths.get(id) !== width)
			);
			widths = now;
			if (changed.size) for (const other of members) if (other !== me) other.take(changed);
		}
		return {
			api: {},
			laid: share,
			chrome() {
				if (started) return;
				started = true;
				queueMicrotask(() => {
					if (ac.signal.aborted) return;
					const root = host.root;
					const first = members.values().next().value;
					members.add(me);
					widths = columns();
					if (first) root.scrollLeft = first.root().scrollLeft;
					root.addEventListener(
						'scroll',
						() => {
							for (const other of members) {
								const target = other.root();
								// The equal value of an echo makes no new event.
								if (other !== me && Math.abs(target.scrollLeft - root.scrollLeft) >= 1)
									target.scrollLeft = root.scrollLeft;
							}
						},
						{ signal: ac.signal, passive: true }
					);
				});
			},
			destroy() {
				ac.abort();
				members.delete(me);
			}
		};
	};
}
