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
		const shape = (i: number) => list.shape(i, !!(states[i] & 2));
		const attributes = (i: number): Attributes => ({
			...shape(i),
			fill: 'currentColor',
			'data-point': '',
			id: id(i),
			role: 'img',
			...stateAttributes(states[i]),
			'aria-label': list.names[i]
		});
		return { ...list, list, series, id, states, shape, attributes };
	}

	/** Writes the attributes that differ from `before`. */
	function write(element: Element, now: Attributes, before: Attributes = {}) {
		for (const name in now) {
			const value = now[name];
			if (value === before[name]) continue;
			if (value == null) element.removeAttribute(name);
			else element.setAttribute(name, value as string);
		}
	}

	const create = (tag: string) => document.createElementNS('http://www.w3.org/2000/svg', tag);

	return {
		read,

		/** The attachment of the group of a series: it keeps the elements up to date. */
		attach(index: () => number) {
			let last: ReturnType<typeof read> | undefined;
			// The paths and then the points. The group can have other children too, as the rule of a
			// tooltip, thus the position of a child does not say what it is.
			let own: Element[] | undefined;
			return (group: Element) => {
				const next = read(index());
				const { list, series, paths, points, tag, names, id, states, shape, attributes } = next;
				const before = last;
				last = next;
				// At the first pass, the group is empty or has only the elements of the server.
				own ??= [...group.children];

				// An element goes in the page after its attributes: the browser then styles it once.
				paths.forEach((path, i) => {
					const element = (own![i] ??= create('path'));
					write(element, path, before?.paths[i]);
					if (!element.parentNode) group.append(element);
				});
				// Another tag makes all of the points again, as when bars get round corners.
				if (before && before.tag !== tag)
					own.splice(paths.length).forEach((element) => element.remove());
				const old = own.splice(paths.length);
				// The keys of a series are unique, and the elements of the server are in the order of its
				// points.
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch map for one pass.
				const places = new Map(
					old.map((_, j) => [(before ?? next).points[j]?.key ?? Symbol(), j] as const)
				);
				const from = points.map(({ key }) => {
					const j = places.get(key) ?? -1;
					places.delete(key);
					return j;
				});
				// First the elements that go away: then most of the others are in their place.
				places.forEach((j) => old[j].remove());

				let at = paths.length ? own[paths.length - 1].nextElementSibling : group.firstElementChild;
				let first: Element | undefined;
				let copy: Attributes = {};
				from.forEach((j, i) => {
					let element = old[j];
					// The pass that the attributes of the element come from. An element of the server has
					// none, and it has its fixed attributes. A new one is a copy of the first new one,
					// without a state, thus most of it is right already.
					const was = element && before;
					if (!element) {
						if (!first) {
							copy = { ...attributes(i), ...stateAttributes(0) };
							write((first = create(tag)), copy);
						}
						element = first.cloneNode() as Element;
					}
					// Only what can differ: an update then makes few objects for a point.
					const state = was ? was.states[j] : 0;
					const moved = states[i] !== state;
					if (moved) write(element, stateAttributes(states[i]), stateAttributes(state));
					if (moved || i !== j || was?.list !== list)
						write(element, shape(i), was ? was.shape(j) : copy);
					if (names[i] !== was?.names[j]) element.setAttribute('aria-label', names[i]);
					// The id holds the place of the series too: it moves when a series before it goes away.
					if (i !== j || was?.series !== series) element.id = id(i);
					if (element === at) at = at.nextElementSibling;
					else group.insertBefore(element, at);
					own!.push(element);
				});
			};
		}
	};
}
