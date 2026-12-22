import { Slice, type Node } from '../model/index.js';

import { Step, StepResult } from './step.js';
import { StepMap, type Mappable } from './map.js';

export class ReplaceStep extends Step {
	constructor(
		readonly from: number,
		readonly to: number,
		readonly slice: Slice,
		readonly structure = false
	) {
		super();
	}

	get stepType() {
		return 'replace';
	}

	apply(doc: Node) {
		if (this.structure && contentBetween(doc, this.from, this.to))
			return StepResult.fail('Structure replace would overwrite content');
		return StepResult.fromReplace(doc, this.from, this.to, this.slice);
	}

	getMap() {
		return new StepMap([this.from, this.to - this.from, this.slice.size]);
	}

	invert(doc: Node) {
		return new ReplaceStep(this.from, this.from + this.slice.size, doc.slice(this.from, this.to));
	}

	map(mapping: Mappable) {
		const to = mapping.mapResult(this.to, -1);
		const from =
			this.from == this.to && ReplaceStep.MAP_BIAS < 0 ? to : mapping.mapResult(this.from, 1);
		if (from.deletedAcross && to.deletedAcross) return null;
		return new ReplaceStep(from.pos, Math.max(from.pos, to.pos), this.slice, this.structure);
	}

	merge(other: Step) {
		if (!(other instanceof ReplaceStep) || other.structure || this.structure) return null;

		if (
			this.from + this.slice.size == other.from &&
			!this.slice.openEnd &&
			!other.slice.openStart
		) {
			const slice =
				this.slice.size + other.slice.size == 0
					? Slice.empty
					: new Slice(
							this.slice.content.append(other.slice.content),
							this.slice.openStart,
							other.slice.openEnd
						);
			return new ReplaceStep(this.from, this.to + (other.to - other.from), slice, this.structure);
		} else if (other.to == this.from && !this.slice.openStart && !other.slice.openEnd) {
			const slice =
				this.slice.size + other.slice.size == 0
					? Slice.empty
					: new Slice(
							other.slice.content.append(this.slice.content),
							other.slice.openStart,
							this.slice.openEnd
						);
			return new ReplaceStep(other.from, this.to, slice, this.structure);
		} else {
			return null;
		}
	}

	static MAP_BIAS: -1 | 1 = 1;
}

export class ReplaceAroundStep extends Step {
	constructor(
		readonly from: number,
		readonly to: number,
		readonly gapFrom: number,
		readonly gapTo: number,
		readonly slice: Slice,
		readonly insert: number,
		readonly structure = false
	) {
		super();
	}

	get stepType() {
		return 'replaceAround';
	}

	apply(doc: Node) {
		if (
			this.structure &&
			(contentBetween(doc, this.from, this.gapFrom) || contentBetween(doc, this.gapTo, this.to))
		)
			return StepResult.fail('Structure gap-replace would overwrite content');

		const gap = doc.slice(this.gapFrom, this.gapTo);
		if (gap.openStart || gap.openEnd) return StepResult.fail('Gap is not a flat range');
		const inserted = this.slice.insertAt(this.insert, gap.content);
		if (!inserted) return StepResult.fail('Content does not fit in gap');
		return StepResult.fromReplace(doc, this.from, this.to, inserted);
	}

	getMap() {
		return new StepMap([
			this.from,
			this.gapFrom - this.from,
			this.insert,
			this.gapTo,
			this.to - this.gapTo,
			this.slice.size - this.insert
		]);
	}

	invert(doc: Node) {
		const gap = this.gapTo - this.gapFrom;
		return new ReplaceAroundStep(
			this.from,
			this.from + this.slice.size + gap,
			this.from + this.insert,
			this.from + this.insert + gap,
			doc.slice(this.from, this.to).removeBetween(this.gapFrom - this.from, this.gapTo - this.from),
			this.gapFrom - this.from,
			this.structure
		);
	}

	map(mapping: Mappable) {
		const from = mapping.mapResult(this.from, 1);
		const to = mapping.mapResult(this.to, -1);
		const gapFrom = this.from == this.gapFrom ? from.pos : mapping.map(this.gapFrom, -1);
		const gapTo = this.to == this.gapTo ? to.pos : mapping.map(this.gapTo, 1);
		if (
			(from.deletedAcross && to.deletedAcross) ||
			gapFrom < from.pos ||
			gapTo > to.pos ||
			gapFrom > gapTo
		)
			return null;
		return new ReplaceAroundStep(
			from.pos,
			to.pos,
			gapFrom,
			gapTo,
			this.slice,
			this.insert,
			this.structure
		);
	}
}

function contentBetween(doc: Node, from: number, to: number) {
	const $from = doc.resolve(from);
	let dist = to - from;
	let depth = $from.depth;
	while (dist > 0 && depth > 0 && $from.indexAfter(depth) == $from.node(depth).childCount) {
		depth--;
		dist--;
	}
	if (dist > 0) {
		let next = $from.node(depth).maybeChild($from.indexAfter(depth));
		while (dist > 0) {
			if (!next || next.isLeaf) return true;
			next = next.firstChild;
			dist--;
		}
	}
	return false;
}
