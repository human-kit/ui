export interface Mappable {
	map: (pos: number, assoc?: number) => number;

	mapResult: (pos: number, assoc?: number) => MapResult;
}

// Recovery values encode a range index and an offset. They are
// represented as numbers, because tons of them will be created when
// mapping, for example, a large number of decorations. The number's
// lower 16 bits provide the index, the remaining bits the offset.
//
// Note: We intentionally don't use bit shift operators to en- and
// decode these, since those clip to 32 bits, which we might in rare
// cases want to overflow. A 64-bit float can represent 48-bit
// integers precisely.

const lower16 = 0xffff;
const factor16 = Math.pow(2, 16);

function makeRecover(index: number, offset: number) {
	return index + offset * factor16;
}
function recoverIndex(value: number) {
	return value & lower16;
}
function recoverOffset(value: number) {
	return (value - (value & lower16)) / factor16;
}

const DEL_BEFORE = 1;
const DEL_AFTER = 2;
const DEL_ACROSS = 4;
const DEL_SIDE = 8;

export class MapResult {
	constructor(
		readonly pos: number,
		/** @internal */ readonly delInfo: number,
		/** @internal */ readonly recover: number | null
	) {}

	get deleted() {
		return (this.delInfo & DEL_SIDE) > 0;
	}

	get deletedBefore() {
		return (this.delInfo & (DEL_BEFORE | DEL_ACROSS)) > 0;
	}

	get deletedAfter() {
		return (this.delInfo & (DEL_AFTER | DEL_ACROSS)) > 0;
	}

	get deletedAcross() {
		return (this.delInfo & DEL_ACROSS) > 0;
	}
}

export class StepMap implements Mappable {
	constructor(
		/** @internal */ readonly ranges: readonly number[],
		/** @internal */ readonly inverted = false
	) {
		if (!ranges.length && StepMap.empty) return StepMap.empty;
	}

	/** @internal */ recover(value: number) {
		let diff = 0;
		const index = recoverIndex(value);
		if (!this.inverted)
			for (let i = 0; i < index; i++) diff += this.ranges[i * 3 + 2] - this.ranges[i * 3 + 1];
		return this.ranges[index * 3] + diff + recoverOffset(value);
	}

	mapResult(pos: number, assoc = 1): MapResult {
		return this._map(pos, assoc, false) as MapResult;
	}

	map(pos: number, assoc = 1): number {
		return this._map(pos, assoc, true) as number;
	}

	/** @internal */ _map(pos: number, assoc: number, simple: boolean) {
		let diff = 0;
		const oldIndex = this.inverted ? 2 : 1;
		const newIndex = this.inverted ? 1 : 2;
		for (let i = 0; i < this.ranges.length; i += 3) {
			const start = this.ranges[i] - (this.inverted ? diff : 0);
			if (start > pos) break;
			const oldSize = this.ranges[i + oldIndex];
			const newSize = this.ranges[i + newIndex];
			const end = start + oldSize;
			if (pos <= end) {
				const side = !oldSize ? assoc : pos == start ? -1 : pos == end ? 1 : assoc;
				const result = start + diff + (side < 0 ? 0 : newSize);
				if (simple) return result;
				const recover = pos == (assoc < 0 ? start : end) ? null : makeRecover(i / 3, pos - start);
				let del = 0;
				if (oldSize) {
					del |= pos == start ? DEL_AFTER : pos == end ? DEL_BEFORE : DEL_ACROSS;
					if (assoc < 0 ? pos != start : pos != end) del |= DEL_SIDE;
				}
				return new MapResult(result, del, recover);
			}
			diff += newSize - oldSize;
		}
		return simple ? pos + diff : new MapResult(pos + diff, 0, null);
	}

	forEach(f: (oldStart: number, oldEnd: number, newStart: number, newEnd: number) => void) {
		const oldIndex = this.inverted ? 2 : 1;
		const newIndex = this.inverted ? 1 : 2;
		for (let i = 0, diff = 0; i < this.ranges.length; i += 3) {
			const start = this.ranges[i];
			const oldStart = start - (this.inverted ? diff : 0);
			const newStart = start + (this.inverted ? 0 : diff);
			const oldSize = this.ranges[i + oldIndex];
			const newSize = this.ranges[i + newIndex];
			f(oldStart, oldStart + oldSize, newStart, newStart + newSize);
			diff += newSize - oldSize;
		}
	}

	invert() {
		return new StepMap(this.ranges, !this.inverted);
	}

	/** One map for this change and the one after it. */
	compose(other: StepMap) {
		if (!this.ranges.length) return other;
		if (!other.ranges.length) return this;

		const cur0 = new RangeCursor(this);
		const cur1 = new RangeCursor(other);
		const result: number[] = [];
		for (;;) {
			if (cur0.fromA == 1e9 && cur1.fromA == 1e9) return new StepMap(result);
			let fromA;
			let toMid;
			let del;
			let ins;
			if (cur0.fromB < cur1.fromA) {
				({ fromA, del, ins } = cur0);
				toMid = cur0.fromB + ins;
				cur0.next();
			} else {
				({ del, ins } = cur1);
				fromA = cur1.fromA - cur0.off;
				toMid = cur1.fromA + del;
				cur1.next();
			}
			for (;;) {
				if (cur0.fromB < cur1.fromA && cur0.fromB < toMid) {
					// Overlap of cur0.fromB to min(cur0.fromB + ins, toMid)
					const overlap = Math.min(cur0.fromB + cur0.ins, toMid) - cur0.fromB;
					del += cur0.del - overlap;
					ins += cur0.ins - overlap;
					toMid = Math.max(toMid, cur0.fromB + cur0.ins);
					cur0.next();
				} else if (cur1.fromA < toMid) {
					// Overlap from cur1.fromA to min(cur1.fromA + del, toMid)
					const overlap = Math.min(cur1.fromA + cur1.del, toMid) - cur1.fromA;
					del += cur1.del - overlap;
					ins += cur1.ins - overlap;
					toMid = Math.max(toMid, cur1.fromA + cur1.del);
					cur1.next();
				} else {
					break;
				}
			}
			result.push(fromA, del, ins);
		}
	}

	static empty = new StepMap([]);
}

class RangeCursor {
	fromA = -1;
	fromB = -1;
	del = 0;
	ins = 0;
	off = 0;
	i = 0;
	ranges: readonly number[];
	inverted: boolean;

	constructor(map: StepMap) {
		this.ranges = map.ranges;
		this.inverted = map.inverted;
		this.next();
	}

	next() {
		this.off += this.ins - this.del;
		if (this.i == this.ranges.length) {
			this.fromA = this.fromB = 1e9;
			this.ins = this.del = 0;
		} else if (this.inverted) {
			this.fromB = this.ranges[this.i++];
			this.ins = this.ranges[this.i++];
			this.del = this.ranges[this.i++];
			this.fromA = this.fromB - this.off;
		} else {
			this.fromA = this.ranges[this.i++];
			this.del = this.ranges[this.i++];
			this.ins = this.ranges[this.i++];
			this.fromB = this.fromA + this.off;
		}
		return this;
	}
}

export class Mapping implements Mappable {
	constructor(
		maps?: readonly StepMap[],
		/** @internal */ public mirror?: number[],
		public from = 0,
		public to = maps ? maps.length : 0
	) {
		this._maps = (maps as StepMap[]) || [];
		this.ownData = !(maps || mirror);
	}

	get maps(): readonly StepMap[] {
		return this._maps;
	}

	/** @internal */ private _maps: StepMap[];
	// False if maps/mirror are shared arrays that we shouldn't mutate
	/** @internal */ private ownData: boolean;

	slice(from = 0, to = this.maps.length) {
		return new Mapping(this._maps, this.mirror, from, to);
	}

	appendMap(map: StepMap, mirrors?: number) {
		if (!this.ownData) {
			this._maps = this._maps.slice();
			this.mirror = this.mirror && this.mirror.slice();
			this.ownData = true;
		}
		this.to = this._maps.push(map);
		if (mirrors != null) this.setMirror(this._maps.length - 1, mirrors);
	}

	appendMapping(mapping: Mapping) {
		for (let i = mapping.from, startSize = this._maps.length; i < mapping.to; i++) {
			let mirr = mapping.getMirror(i);
			if (mirr != null)
				mirr = mirr < i && mirr >= mapping.from ? startSize + (mirr - mapping.from) : undefined;
			this.appendMap(mapping._maps[i], mirr);
		}
	}

	getMirror(n: number): number | undefined {
		if (this.mirror)
			for (let i = 0; i < this.mirror.length; i++)
				if (this.mirror[i] == n) return this.mirror[i + (i % 2 ? -1 : 1)];
	}

	/** @internal */ setMirror(n: number, m: number) {
		if (!this.mirror) this.mirror = [];
		this.mirror.push(n, m);
	}

	appendMappingInverted(mapping: Mapping) {
		for (
			let i = mapping.to - 1, totalSize = this._maps.length + (mapping.to - mapping.from);
			i >= mapping.from;
			i--
		) {
			let mirr = mapping.getMirror(i);
			if (mirr != null)
				mirr = mirr > i && mirr < mapping.to ? totalSize - (mirr - mapping.from) - 1 : undefined;
			this.appendMap(mapping._maps[i].invert(), mirr);
		}
	}

	invert() {
		const inverse = new Mapping();
		inverse.appendMappingInverted(this);
		return inverse;
	}

	map(pos: number, assoc = 1) {
		if (this.mirror) return this._map(pos, assoc, true) as number;
		for (let i = this.from; i < this.to; i++) pos = this._maps[i].map(pos, assoc);
		return pos;
	}

	mapResult(pos: number, assoc = 1) {
		return this._map(pos, assoc, false) as MapResult;
	}

	/** @internal */ _map(pos: number, assoc: number, simple: boolean) {
		let delInfo = 0;

		for (let i = this.from; i < this.to; i++) {
			const map = this._maps[i];
			const result = map.mapResult(pos, assoc);
			if (result.recover != null) {
				const corr = this.getMirror(i);
				if (corr != null && corr > i && corr < this.to) {
					i = corr;
					pos = this._maps[corr].recover(result.recover);
					continue;
				}
			}

			delInfo |= result.delInfo;
			pos = result.pos;
		}

		return simple ? pos : new MapResult(pos, delInfo, null);
	}
}
