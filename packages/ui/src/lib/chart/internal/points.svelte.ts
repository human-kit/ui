import {
	getChartPoints,
	stateAttributes,
	type ChartContext,
	type ChartSeries,
	type ChartValue
} from '../root/context.js';

type Attributes = Record<string, ChartValue | undefined>;

/** What a mark draws for a series. */
type Shapes = {
	/** The attributes of the paths before the points, as the line of the series. */
	paths?: Attributes[];
	/** The element of a point. */
	tag: string;
	/** The attributes of the shape of the point `i`. */
	shape(i: number, focused: boolean): Attributes;
};

/**
 * Makes the elements of the series of a mark. The points are most of the cost of a chart, thus
 * they have no block and no signal of their own: one function for each series writes only what
 * changed. An element stays with the key of its point, as in a keyed each block.
 *
 * @param ctx the context of the chart
 * @param mark the id of the mark
 * @param groups the series of the mark
 * @param shapes gives the shapes of a series. It reads all of the props and signals: the function
 * `shape` must read none, because a later pass calls it for the values of this one.
 */
export function pointRenderer(
	ctx: ChartContext,
	mark: string,
	groups: () => ChartSeries[],
	shapes: (series: number) => Shapes
) {
	const chart = getChartPoints();
	// The names of the points change with the data and the formats, not with the size of the chart.
	const labels = $derived(groups().map((s) => s.points.map((p) => chart.label(mark, p))));
	// A list is the same object until the data or the layout change.
	const lists = $derived(
		groups().map(({ points }, si) => ({ paths: [], ...shapes(si), points, names: labels[si] }))
	);

	/** All that a pass writes for a series. */
	function read(series: number) {
		const list = lists[series];
		const id = (i: number) => ctx.pointId(mark, series, i);
		const states = list.points.map((point, i) => chart.state(id(i), point));
		const attributes = (i: number): Attributes => ({
			...list.shape(i, !!(states[i] & 2)),
			fill: 'currentColor',
			'data-point': '',
			id: id(i),
			role: 'img',
			...stateAttributes(states[i]),
			'aria-label': list.names[i]
		});
		return { ...list, list, states, attributes };
	}

	/** Writes the attributes that differ from `before`, and gives the new ones. */
	function write(element: Element, now: Attributes, before: Attributes = {}) {
		for (const name in now) {
			const value = now[name];
			if (value === before[name]) continue;
			if (value == null) element.removeAttribute(name);
			else element.setAttribute(name, `${value}`);
		}
		return now;
	}

	const create = (tag: string) => document.createElementNS('http://www.w3.org/2000/svg', tag);

	return {
		read,

		/** The attachment of the group of a series: it keeps the elements up to date. */
		attach(index: () => number) {
			let last: ReturnType<typeof read> | undefined;
			return (group: Element) => {
				const next = read(index());
				const { list, paths, points, tag, states, attributes } = next;
				const before = last;
				last = next;

				// An element goes in the page after its attributes: the browser then styles it once.
				paths.forEach((path, i) => {
					const element = group.children[i] ?? create('path');
					write(element, path, before?.paths[i]);
					if (!element.parentNode) group.append(element);
				});
				const old = [...group.children].slice(paths.length);
				if (before?.list === list) {
					// Only a state changed, as when the focus moves: that is one or two points.
					states.forEach((state, i) => {
						if (state !== before.states[i]) write(old[i], attributes(i), before.attributes(i));
					});
					return;
				}

				// The keys of a series are unique, and the elements of the server are in the order of its
				// points. An element with another tag is its own key: no point finds it.
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
				const places = new Map(
					old.map((e, j) => {
						const point = (before ?? next).points[j];
						return [point && e.tagName === tag ? point.key : e, j] as const;
					})
				);
				const from = points.map(({ key }) => {
					const j = places.get(key) ?? -1;
					places.delete(key);
					return j;
				});
				// First the elements that go away: then most of the others are in their place.
				places.forEach((j) => old[j].remove());

				let at: Element | null | undefined = group.children[paths.length];
				// A new element is a copy of the first new one: most of its attributes are right already.
				let first: Element | undefined;
				let copied: Attributes = {};
				from.forEach((j, i) => {
					let element = old[j];
					if (!element) {
						if (!first) copied = write((first = create(tag)), attributes(i));
						element = first.cloneNode() as Element;
					}
					write(element, attributes(i), j < 0 ? copied : before?.attributes(j));
					if (element === at) at = at.nextElementSibling;
					else group.insertBefore(element, at ?? null);
				});
			};
		}
	};
}
