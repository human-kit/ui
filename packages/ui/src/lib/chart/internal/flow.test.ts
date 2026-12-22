import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { flowGraph, flowLayout, type FlowRow } from './flow.js';

const rows = (...links: [string, string, number][]): FlowRow[] =>
	links.map(([source, target, value], index) => ({ index, source, target, value }));
const area = { x: 10, y: 5, width: 500, height: 300 };

function randomRows(next: () => number, nodes: number, links: number): FlowRow[] {
	return Array.from({ length: links }, (_, index) => {
		const a = Math.floor(next() * (nodes - 1));
		const b = a + 1 + Math.floor(next() * (nodes - a - 1));
		return { index, source: `n${a}`, target: `n${b}`, value: next() * 50 };
	});
}

describe('flowGraph', () => {
	it('has the columns and the amounts of the nodes', () => {
		const { nodes, layers, lost } = flowGraph(
			rows(['a', 'b', 5], ['a', 'c', 3], ['b', 'd', 2], ['x', 'd', 1])
		);
		// "c" has no exit, thus it is in the last column with "d".
		expect(layers.map((layer) => layer.map((i) => nodes[i].name))).toEqual([
			['a', 'x'],
			['b'],
			['c', 'd']
		]);
		expect(nodes.map((n) => [n.name, n.value])).toEqual([
			['a', 8],
			['b', 5],
			['c', 3],
			['d', 3],
			['x', 1]
		]);
		expect(lost).toBe(0);
	});

	it('leaves out the links that make a loop, and stops', () => {
		const { links, lost } = flowGraph(
			rows(['a', 'b', 1], ['b', 'c', 1], ['c', 'a', 1], ['c', 'c', 1])
		);
		expect(lost).toBe(2);
		expect(links.map((link) => link.index)).toEqual([0, 1]);
		expect(flowGraph([])).toEqual({ nodes: [], links: [], layers: [], lost: 0 });
	});

	it('handles a chain of 20,000 nodes', () => {
		const { layers } = flowGraph(
			Array.from({ length: 20_000 }, (_, i) => ({
				index: i,
				source: `${i}`,
				target: `${i + 1}`,
				value: 1
			}))
		);
		expect(layers).toHaveLength(20_001);
	});
});

describe('flowLayout', () => {
	it('fills the height with one link', () => {
		const { nodes, links } = flowLayout(flowGraph(rows(['a', 'b', 7])), area, 20, 10);
		expect(nodes[0]).toMatchObject({ x: 10, y: 5, width: 20, height: 300 });
		expect(nodes[1]).toMatchObject({ x: 490, y: 5, height: 300 });
		expect(links[0]).toMatchObject({ size: 300, y0: 155, y1: 155 });
	});

	it('keeps the flow, with no overlap and no node out of the area, for all data', () => {
		const next = random(33);
		for (let run = 0; run < 60; run++) {
			const data = randomRows(next, 3 + Math.floor(next() * 20), 1 + Math.floor(next() * 50));
			const { nodes, links, layers } = flowLayout(flowGraph(data), area, 12, 8);
			expect(links).toHaveLength(data.length);
			// One scale for all of the links.
			const k = links[0].size / links[0].value;
			for (const link of links) {
				expect(link.size).toBeCloseTo(link.value * k, 6);
				expect(nodes[link.target].layer).toBeGreaterThan(nodes[link.source].layer);
				const half = link.size / 2;
				for (const [y, node] of [
					[link.y0, nodes[link.source]],
					[link.y1, nodes[link.target]]
				] as const) {
					expect(y - half).toBeGreaterThanOrEqual(node.y - 1e-6);
					expect(y + half).toBeLessThanOrEqual(node.y + node.height + 1e-6);
				}
			}
			for (const node of nodes) {
				const total = (ids: number[]) => ids.reduce((sum, id) => sum + links[id].size, 0);
				const flow = Math.max(total(node.incoming), total(node.outgoing));
				expect(node.height).toBeCloseTo(flow, 6);
				expect(node.y).toBeGreaterThanOrEqual(area.y - 1e-6);
				expect(node.y + node.height).toBeLessThanOrEqual(area.y + area.height + 1e-6);
				expect(node.x).toBeGreaterThanOrEqual(area.x - 1e-6);
				expect(node.x + node.width).toBeLessThanOrEqual(area.x + area.width + 1e-6);
				// The bands at one side are next to each other.
				node.outgoing.forEach((id, i) => {
					if (!i) return;
					const before = links[node.outgoing[i - 1]];
					expect(links[id].y0 - links[id].size / 2).toBeCloseTo(before.y0 + before.size / 2, 6);
				});
			}
			for (const layer of layers) {
				const column = layer.map((i) => nodes[i]).sort((a, b) => a.y - b.y);
				column.forEach((node, i) => {
					if (i)
						expect(node.y).toBeGreaterThanOrEqual(column[i - 1].y + column[i - 1].height - 1e-6);
				});
			}
		}
	});

	it('has only finite numbers without space, with zeros and with huge amounts', () => {
		for (const data of [
			rows(['a', 'b', 0]),
			rows(['a', 'b', 1.7e308], ['a', 'c', 1.7e308], ['b', 'd', 1e-300])
		]) {
			for (const space of [area, { x: 0, y: 0, width: 0, height: 0 }]) {
				const { nodes, links } = flowLayout(flowGraph(data), space, 12, 8);
				for (const n of nodes)
					expect([n.x, n.y, n.width, n.height].every(Number.isFinite)).toBe(true);
				for (const l of links) expect([l.y0, l.y1, l.size].every(Number.isFinite)).toBe(true);
			}
		}
	});
});
