/** Data with a fixed seed for the property tests. */
export function random(seed: number) {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const int = (max: number) => Math.floor(next() * max);
	const pick = <T>(list: readonly T[]) => list[int(list.length)];
	return { next, int, pick, chance: (p: number) => next() < p };
}

const NAMES = ['ana', 'Ana', 'Álvaro', 'bruno', 'item2', 'item10', 'Zoë', 'zoe', '', 'a b c'];
const CITIES = ['Lima', 'Quito', 'São Paulo', 'Bogotá'];

export function makeRows(seed: number, n: number) {
	const r = random(seed);
	return Array.from({ length: n }, (_, id) => ({
		id,
		name: r.chance(0.1) ? null : r.pick(NAMES),
		city: r.pick(CITIES),
		kind: r.chance(0.1) ? null : r.pick(['a', 'b', 'c']),
		qty: r.chance(0.15) ? null : r.int(20) - 5,
		price: r.chance(0.1) ? null : Math.round((r.next() * 200 - 100) * 8) / 8,
		day: r.chance(0.1) ? null : `2024-0${1 + r.int(3)}-1${r.int(5)}`,
		at: r.chance(0.1) ? null : new Date(Date.UTC(2024, r.int(3), 10 + r.int(5), r.int(24))),
		big: r.chance(0.1) ? null : BigInt(r.int(50) - 10),
		ok: r.chance(0.1) ? null : r.chance(0.5)
	}));
}
export type Row = ReturnType<typeof makeRows>[number];
