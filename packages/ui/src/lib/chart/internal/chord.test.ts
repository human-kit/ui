import { describe, expect, it } from 'vitest';
import { chordLayout, type ChordEnd } from './chord.js';
import type { FlowRow } from './flow.js';

const TURN = 2 * Math.PI;
const rows = (list: [string, string, number][]): FlowRow[] =>
	list.map(([source, target, value], index) => ({ index, source, target, value }));
const degrees = ([a, b]: ChordEnd) => [a, b].map((v) => Math.round((v / TURN) * 3600) / 10);
const length = ([a, b]: ChordEnd) => b - a;

/** The same pseudo random numbers in each run. */
function random(seed: number) {
	return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe('chordLayout', () => {
	it('gives each node the sum of its amounts', () => {
		// 6 units, with two ends each: 12 units on the circle, thus 30 degrees for each unit.
		const { nodes, links } = chordLayout(
			rows([
				['a', 'b', 3],
				['b', 'c', 2],
				['c', 'a', 1]
			])
		);
		expect(nodes.map(({ name, start, end }) => [name, ...degrees([start, end])])).toEqual([
			['a', 0, 120],
			['b', 120, 270],
			['c', 270, 360]
		]);
		expect(nodes.map((node) => [node.out, node.in])).toEqual([
			[3, 1],
			[2, 3],
			[1, 2]
		]);
		// On `a`, the end of `c` is before the end of `b`: `c` is the node before `a`.
		expect(links.map(({ from, to }) => [degrees(from), degrees(to)])).toEqual([
			[
				[30, 120],
				[120, 210]
			],
			[
				[210, 270],
				[270, 330]
			],
			[
				[330, 360],
				[0, 30]
			]
		]);
	});

	it('puts a gap between two nodes, and uses half of the circle at most', () => {
		const data = rows([['a', 'b', 1]]);
		const small = chordLayout(data, 0.1).nodes;
		expect(small[1].start - small[0].end).toBeCloseTo(0.1);
		expect(TURN - small[1].end).toBeCloseTo(0.1);
		const large = chordLayout(data, 9).nodes;
		expect(large[0].end - large[0].start).toBeCloseTo(Math.PI / 2);
		expect(chordLayout(rows([['a', 'a', 1]]), 1).nodes[0].end).toBeCloseTo(TURN);
	});

	it('puts a link of a node with itself on one arc', () => {
		const { nodes, links } = chordLayout(rows([['a', 'a', 5]]));
		expect(degrees(links[0].from)).toEqual([0, 180]);
		expect(degrees(links[0].to)).toEqual([180, 360]);
		expect(nodes[0]).toMatchObject({ out: 5, in: 5, outgoing: [0], incoming: [] });
	});

	it('has no crossing between the two links of two nodes', () => {
		const { links } = chordLayout(
			rows([
				['a', 'b', 1],
				['b', 'a', 1]
			])
		);
		// Around the circle: the ends of link 0, link 1, link 1, link 0.
		const around = links
			.flatMap(({ from, to }, i) => [from[0], to[0]].map((angle) => [angle, i]))
			.sort((p, q) => p[0] - q[0])
			.map(([, i]) => i);
		expect(around.join('')).toMatch(/^(0110|1001|0011|1100)$/);
	});

	it.each([1, 7, 42])('keeps the properties of the layout with random links, seed %d', (seed) => {
		const next = random(seed);
		const data = rows(
			Array.from({ length: 120 }, () => [
				`n${Math.floor(next() * 14)}`,
				`n${Math.floor(next() * 14)}`,
				0.01 + next() * 100
			])
		);
		const gap = 0.02;
		const { nodes, links } = chordLayout(data, gap);
		const unit = length(links[0].from) / links[0].value;
		for (const { from, to, value } of links) {
			// The two ends of a ribbon are equal, and all of the ribbons use one scale.
			expect(length(from)).toBeCloseTo(value * unit, 9);
			expect(length(to)).toBeCloseTo(value * unit, 9);
		}
		// The ends cover each arc without a hole and without an overlap.
		const ends = links.flatMap(({ from, to }) => [from, to]).sort((p, q) => p[0] - q[0]);
		for (const node of nodes) {
			const own = ends.filter((e) => e[0] >= node.start - 1e-9 && e[1] <= node.end + 1e-9);
			expect(own[0][0]).toBeCloseTo(node.start, 9);
			expect(own[own.length - 1][1]).toBeCloseTo(node.end, 9);
			own.slice(1).forEach((end, i) => expect(end[0]).toBeCloseTo(own[i][1], 9));
			expect(node.end - node.start).toBeCloseTo((node.in + node.out) * unit, 9);
		}
		expect(nodes[nodes.length - 1].end + gap).toBeCloseTo(TURN, 9);
		// What goes out of all of the nodes comes in somewhere.
		const sum = (field: 'in' | 'out') => nodes.reduce((total, node) => total + node[field], 0);
		expect(sum('in')).toBeCloseTo(sum('out'), 6);
	});

	it('has no crossing between two ribbons that share a node', () => {
		const names = ['a', 'b', 'c', 'd', 'e', 'f'];
		const data = rows(names.slice(1).map((name): [string, string, number] => ['a', name, 1]));
		const { links } = chordLayout(data);
		const middle = ([a, b]: ChordEnd) => (a + b) / 2;
		for (const p of links) {
			for (const q of links) {
				if (p === q) continue;
				const [a, b] = [middle(p.from), middle(p.to)].sort((x, y) => x - y);
				const between = [q.from, q.to].filter((end) => middle(end) > a && middle(end) < b);
				// Two chords cross when only one end of the second is between the ends of the first.
				expect(between.length).not.toBe(1);
			}
		}
	});

	it('stays finite with no rows and with huge amounts', () => {
		expect(chordLayout([])).toEqual({ nodes: [], links: [] });
		const { nodes } = chordLayout(
			rows([
				['a', 'b', 1.7e308],
				['b', 'c', 1.7e308],
				['c', 'd', 1e-300]
			])
		);
		expect(nodes.flatMap(({ start, end }) => [start, end]).every(Number.isFinite)).toBe(true);
		expect(nodes[3].end).toBeCloseTo(TURN);
	});
});
