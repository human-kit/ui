import type { FlowRow } from './flow.js';

/** An angle where a ribbon touches the circle: its start and its end, clockwise from the top. */
export type ChordEnd = [start: number, end: number];

export type ChordLink = {
	/** The index of the row. */
	index: number;
	source: number;
	target: number;
	value: number;
	from: ChordEnd;
	to: ChordEnd;
};

export type ChordNode = {
	name: string;
	/** The amounts that go out of the node and that come in. */
	out: number;
	in: number;
	start: number;
	end: number;
	/** The places of the links that go out, clockwise, and of those that only come in. */
	outgoing: number[];
	incoming: number[];
};

export type Chords = { nodes: ChordNode[]; links: ChordLink[] };

/**
 * Puts the nodes around a circle, with `gap` radians between two of them. A node has one place
 * for each end of its links, thus its arc is as long as the sum of its amounts. All of the ends
 * use one scale. The ends of a node are in the order of the other nodes, thus two ribbons of one
 * node do not cross.
 */
export function chordLayout(rows: readonly FlowRow[], gap = 0): Chords {
	const nodes: ChordNode[] = [];
	const places = new Map<string, number>();
	const place = (name: string) => {
		let at = places.get(name);
		if (at === undefined) {
			places.set(name, (at = nodes.length));
			nodes.push({ name, out: 0, in: 0, start: 0, end: 0, outgoing: [], incoming: [] });
		}
		return at;
	};
	const links = rows.map(({ index, source, target, value }): ChordLink => ({
		index,
		source: place(source),
		target: place(target),
		value,
		from: [0, 0],
		to: [0, 0]
	}));
	const n = nodes.length;
	if (!n) return { nodes, links };

	// The amounts as fractions of the largest one, thus the sum of huge amounts stays finite.
	const largest = rows.reduce((most, row) => Math.max(most, row.value), 0);
	const total = rows.reduce((sum, row) => sum + row.value / largest, 0) * 2;
	// The gaps never use more than half of the circle.
	const space = n > 1 ? Math.min(Math.max(gap, 0), Math.PI / n) : 0;
	const unit = (2 * Math.PI - space * n) / total;

	type End = { link: number; end: ChordEnd; other: number };
	const ends: End[][] = nodes.map(() => []);
	links.forEach(({ source, target, from, to, value }, link) => {
		ends[source].push({ link, end: from, other: target });
		ends[target].push({ link, end: to, other: source });
		nodes[source].out += value;
		nodes[target].in += value;
	});

	let angle = 0;
	nodes.forEach((node, i) => {
		// Clockwise on the arc of a node, the other nodes come from the nearest one before it to the
		// nearest one after it. Two links between the same nodes have opposite orders at the two ends.
		const away = (end: End) => (i - end.other + n) % n;
		ends[i].sort((a, b) => away(a) - away(b) || (i <= a.other ? a.link - b.link : b.link - a.link));
		node.start = angle;
		for (const { link, end } of ends[i]) {
			end[0] = angle;
			angle += (links[link].value / largest) * unit;
			end[1] = angle;
			if (end === links[link].from) node.outgoing.push(link);
			else if (links[link].source !== i) node.incoming.push(link);
		}
		node.end = angle;
		angle += space;
	});
	return { nodes, links };
}
