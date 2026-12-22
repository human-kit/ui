import { Fragment, Slice, type Node } from '../model/index.js';
import { Step, StepResult } from './step.js';
import { StepMap, type Mappable } from './map.js';

export class AttrStep extends Step {
	constructor(
		readonly pos: number,
		readonly attr: string,
		// The attribute's new value.
		readonly value: any
	) {
		super();
	}

	get stepType() {
		return 'attr';
	}

	apply(doc: Node) {
		const node = doc.nodeAt(this.pos);
		if (!node) return StepResult.fail("No node at attribute step's position");
		const attrs = Object.create(null);
		for (const name in node.attrs) attrs[name] = node.attrs[name];
		attrs[this.attr] = this.value;
		const updated = node.type.create(attrs, null, node.marks);
		return StepResult.fromReplace(
			doc,
			this.pos,
			this.pos + 1,
			new Slice(Fragment.from(updated), 0, node.isLeaf ? 0 : 1)
		);
	}

	getMap() {
		return StepMap.empty;
	}

	invert(doc: Node) {
		return new AttrStep(this.pos, this.attr, doc.nodeAt(this.pos)!.attrs[this.attr]);
	}

	map(mapping: Mappable) {
		const pos = mapping.mapResult(this.pos, 1);
		return pos.deletedAfter ? null : new AttrStep(pos.pos, this.attr, this.value);
	}
}

export class DocAttrStep extends Step {
	constructor(
		readonly attr: string,
		// The attribute's new value.
		readonly value: any
	) {
		super();
	}

	get stepType() {
		return 'docAttr';
	}

	apply(doc: Node) {
		const attrs = Object.create(null);
		for (const name in doc.attrs) attrs[name] = doc.attrs[name];
		attrs[this.attr] = this.value;
		const updated = doc.type.create(attrs, doc.content, doc.marks);
		return StepResult.ok(updated);
	}

	getMap() {
		return StepMap.empty;
	}

	invert(doc: Node) {
		return new DocAttrStep(this.attr, doc.attrs[this.attr]);
	}

	map(_mapping: Mappable) {
		return this;
	}
}
