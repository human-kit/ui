import type { Rect } from './rect.js';

/** A link between two nodes of a flow: its row, the places of its nodes and its amount. */
export type FlowLink = {
	/** The index of the row. */
	index: number;
	source: number;
	target: number;
	value: number;
	/** The amount as a fraction of the largest one, thus the sum of huge amounts stays finite. */
	weight: number;
	/** The middle of the band at its start and at its end, and its thickness, in pixels. */
	y0: number;
	y1: number;
	size: number;
};

/** A node of a flow, with its rectangle. */
export type FlowNode = Rect & {
	name: string;
	/** The larger one of the amount that comes in and the amount that goes out. */
	value: number;
	weight: number;
	/** The column, from 0. */
	layer: number;
	/** The places of the links in the list of links, from the top down. */
	incoming: number[];
	outgoing: number[];
};

export type Flow = { nodes: FlowNode[]; links: FlowLink[]; layers: number[][]; lost: number };

/** A row of a flow before the layout. */
export type FlowRow = { index: number; source: string; target: string; value: number };

/**
 * The nodes and the links of a flow, with a column for each node. A node is one column after the
 * last node that flows into it, and a node without an exit is in the last column. A link that
 * makes a loop has no place in the columns: `lost` is the number of those links.
 */
export function flowGraph(rows: readonly FlowRow[]): Flow {
	const nodes: FlowNode[] = [];
	const places = new Map<string, number>();
	const place = (name: string) => {
		let at = places.get(name);
		if (at === undefined) {
			places.set(name, (at = nodes.length));
			nodes.push({
				name,
				value: 0,
				weight: 0,
				layer: 0,
				incoming: [],
				outgoing: [],
				x: 0,
				y: 0,
				width: 0,
				height: 0
			});
		}
		return at;
	};
	const drafts = rows.map((row) => ({ row, source: place(row.source), target: place(row.target) }));

	// Find the links that go back to a node on the current path. The walk has no recursion.
	const out: number[][] = nodes.map(() => []);
	drafts.forEach((draft, i) => out[draft.source].push(i));
	const state = new Uint8Array(nodes.length); // 0: not seen, 1: on the path, 2: complete.
	const back = new Set<number>();
	nodes.forEach((_, start) => {
		if (state[start]) return;
		const path = [[start, 0]];
		state[start] = 1;
		while (path.length) {
			const top = path[path.length - 1];
			const link = out[top[0]][top[1]++];
			if (link === undefined) {
				state[top[0]] = 2;
				path.pop();
			} else if (state[drafts[link].target] === 1) {
				back.add(link);
			} else if (!state[drafts[link].target]) {
				state[drafts[link].target] = 1;
				path.push([drafts[link].target, 0]);
			}
		}
	});

	const largest = rows.reduce((most, row) => Math.max(most, row.value), 0);
	const links: FlowLink[] = [];
	drafts.forEach(({ row, source, target }, i) => {
		if (back.has(i)) return;
		nodes[source].outgoing.push(links.length);
		nodes[target].incoming.push(links.length);
		const weight = largest ? row.value / largest : 0;
		links.push({
			index: row.index,
			source,
			target,
			value: row.value,
			weight,
			y0: 0,
			y1: 0,
			size: 0
		});
	});

	const sum = (ids: number[], field: 'value' | 'weight') =>
		ids.reduce((total, id) => total + links[id][field], 0);
	const waiting = nodes.map((node) => node.incoming.length);
	const queue = nodes.flatMap((_, i) => (waiting[i] ? [] : [i]));
	let last = 0;
	for (let q = 0; q < queue.length; q++) {
		const node = nodes[queue[q]];
		node.value = Math.max(sum(node.incoming, 'value'), sum(node.outgoing, 'value'));
		node.weight = Math.max(sum(node.incoming, 'weight'), sum(node.outgoing, 'weight'));
		last = Math.max(last, node.layer);
		for (const id of node.outgoing) {
			const { target } = links[id];
			nodes[target].layer = Math.max(nodes[target].layer, node.layer + 1);
			if (--waiting[target] === 0) queue.push(target);
		}
	}
	const layers: number[][] = Array.from({ length: nodes.length ? last + 1 : 0 }, () => []);
	nodes.forEach((node, i) => {
		if (!node.outgoing.length && node.incoming.length) node.layer = last;
		layers[node.layer].push(i);
	});
	return { nodes, links, layers, lost: back.size };
}

/** Sets the positions of the nodes and of the links of a flow in an area. */
export function flowLayout(flow: Flow, area: Rect, nodeWidth: number, padding: number): Flow {
	const nodes = flow.nodes.map((node) => ({
		...node,
		incoming: [...node.incoming],
		outgoing: [...node.outgoing]
	}));
	const links = flow.links.map((link) => ({ ...link }));
	const layers = flow.layers.map((layer) => [...layer]);

	// One scale for all of the columns: the column with the least space per amount sets it. The
	// space between the nodes is not more than a half of the height.
	const most = layers.reduce((n, layer) => Math.max(n, layer.length), 1);
	const gap = Math.min(padding, area.height / 2 / Math.max(most - 1, 1));
	let k = Infinity;
	for (const layer of layers) {
		const total = layer.reduce((sum, i) => sum + nodes[i].weight, 0);
		if (total > 0) k = Math.min(k, (area.height - gap * (layer.length - 1)) / total);
	}
	if (!Number.isFinite(k)) k = 0;
	const width = Math.min(nodeWidth, area.width / Math.max(layers.length, 1));
	const step = layers.length > 1 ? (area.width - width) / (layers.length - 1) : 0;
	for (const link of links) link.size = link.weight * k;
	layers.forEach((layer, column) => {
		const total = layer.reduce((sum, i) => sum + nodes[i].weight * k, 0) + gap * (layer.length - 1);
		let y = area.y + (area.height - total) / 2;
		for (const i of layer) {
			const node = nodes[i];
			Object.assign(node, { x: area.x + step * column, y, width, height: node.weight * k });
			y += node.height + gap;
		}
	});

	const center = (i: number) => nodes[i].y + nodes[i].height / 2;
	// Nodes with the same links have the same center. A rounding error must not set their order,
	// thus the comparison rounds, and the order of the data decides.
	const above = (a: number, b: number) =>
		Math.round(center(a) * 1000) - Math.round(center(b) * 1000) || a - b;
	/** Moves the nodes of a column apart, and keeps them in the area. */
	function separate(layer: number[]) {
		layer.sort(above);
		let y = area.y;
		for (const i of layer) {
			nodes[i].y = Math.max(nodes[i].y, y);
			y = nodes[i].y + nodes[i].height + gap;
		}
		y = area.y + area.height;
		for (let j = layer.length - 1; j >= 0; j--) {
			const node = nodes[layer[j]];
			node.y = Math.min(node.y, y - node.height);
			y = node.y - gap;
		}
	}
	/** Moves each node of a column to the middle of the nodes that it has a link with. */
	function pull(layer: number[], side: 'incoming' | 'outgoing') {
		for (const i of layer) {
			let [sum, total] = [0, 0];
			for (const id of nodes[i][side]) {
				const { weight, source, target } = links[id];
				sum += center(side === 'incoming' ? source : target) * weight;
				total += weight;
			}
			if (total) nodes[i].y = sum / total - nodes[i].height / 2;
		}
		separate(layer);
	}
	for (let pass = 0; pass < 8; pass++) {
		for (let c = layers.length - 2; c >= 0; c--) pull(layers[c], 'outgoing');
		for (let c = 1; c < layers.length; c++) pull(layers[c], 'incoming');
	}

	// The bands at a side of a node are in the order of the nodes at their other end.
	for (const node of nodes) {
		node.outgoing.sort((a, b) => above(links[a].target, links[b].target) || a - b);
		node.incoming.sort((a, b) => above(links[a].source, links[b].source) || a - b);
		let y = node.y;
		for (const id of node.outgoing) {
			links[id].y0 = y + links[id].size / 2;
			y += links[id].size;
		}
		y = node.y;
		for (const id of node.incoming) {
			links[id].y1 = y + links[id].size / 2;
			y += links[id].size;
		}
	}
	return { nodes, links, layers, lost: flow.lost };
}
