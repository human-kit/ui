import { Fragment, Slice, type Node, type TextNode, Mark } from '../model/index.js';
import { Step, StepResult } from './step.js';
import type { Mappable } from './map.js';

/**
 * Gives new marks to the inline nodes between two positions. Only the nodes on the path to the
 * range are new: a mark over a long document takes one step for each text block, thus a step
 * must not read the whole document.
 */
function mapMarks(
	node: Node,
	from: number,
	to: number,
	f: (node: Node, parent: Node) => readonly Mark[]
): Node {
	if (from >= to) return node;
	const { content } = node.content;
	let result: Node[] | null = null;
	let i = 0;
	for (let pos = 0; pos < to && i < content.length; i++) {
		const child = content[i];
		const end = pos + child.nodeSize;
		if (end > from) {
			let next: Node[];
			if (child.isText) {
				const cutFrom = Math.max(0, from - pos);
				const cutTo = Math.min(child.nodeSize, to - pos);
				const middle = child.cut(cutFrom, cutTo);
				const marked = middle.mark(f(middle, node));
				next =
					marked == middle
						? [child]
						: [
								...(cutFrom ? [child.cut(0, cutFrom)] : []),
								marked,
								...(cutTo < child.nodeSize ? [child.cut(cutTo)] : [])
							];
			} else {
				let changed = child.content.size
					? mapMarks(
							child,
							Math.max(0, from - pos - 1),
							Math.min(child.content.size, to - pos - 1),
							f
						)
					: child;
				if (child.isInline) changed = changed.mark(f(changed, node));
				next = [changed];
			}
			if (!result && (next.length > 1 || next[0] != child)) result = content.slice(0, i);
			if (result) for (const item of next) addNode(item, result);
		}
		pos = end;
	}
	if (!result) return node;
	if (i < content.length) addNode(content[i++], result);
	while (i < content.length) result.push(content[i++]);
	return node.copy(new Fragment(result, node.content.size));
}

/** Adds a node, and joins two texts with the same marks. */
function addNode(node: Node, target: Node[]) {
	const last = target[target.length - 1];
	if (last && node.isText && last.isText && last.sameMarkup(node)) {
		target[target.length - 1] = (last as TextNode).withText(last.text! + node.text!);
	} else {
		target.push(node);
	}
}

export class AddMarkStep extends Step {
	constructor(
		readonly from: number,
		readonly to: number,
		readonly mark: Mark
	) {
		super();
	}

	get stepType() {
		return 'addMark';
	}

	apply(doc: Node) {
		const { mark } = this;
		return StepResult.ok(
			mapMarks(doc, this.from, this.to, (node, parent) =>
				node.isAtom && parent.type.allowsMarkType(mark.type)
					? mark.addToSet(node.marks)
					: node.marks
			)
		);
	}

	invert(doc: Node): Step {
		return invertMarks(doc, this, (node, remove, add) => {
			const added = this.mark.addToSet(node.marks);
			if (Mark.sameSet(added, node.marks)) return;
			remove(this.mark);
			for (const mark of node.marks) if (!mark.isInSet(added)) add(mark);
		});
	}

	map(mapping: Mappable): Step | null {
		const from = mapping.map(this.from, 1);
		const to = mapping.map(this.to, -1);
		if (from >= to) return null;
		return new AddMarkStep(from, to, this.mark);
	}

	merge(other: Step): Step | null {
		if (
			other instanceof AddMarkStep &&
			other.mark.eq(this.mark) &&
			this.from <= other.to &&
			this.to >= other.from
		)
			return new AddMarkStep(
				Math.min(this.from, other.from),
				Math.max(this.to, other.to),
				this.mark
			);
		return null;
	}
}

export class RemoveMarkStep extends Step {
	constructor(
		readonly from: number,
		readonly to: number,
		readonly mark: Mark
	) {
		super();
	}

	get stepType() {
		return 'removeMark';
	}

	apply(doc: Node) {
		return StepResult.ok(
			mapMarks(doc, this.from, this.to, (node) => this.mark.removeFromSet(node.marks))
		);
	}

	invert(doc: Node): Step {
		return invertMarks(doc, this, (node, _remove, add) => {
			if (this.mark.isInSet(node.marks)) add(this.mark);
		});
	}

	map(mapping: Mappable): Step | null {
		const from = mapping.map(this.from, 1);
		const to = mapping.map(this.to, -1);
		if (from >= to) return null;
		return new RemoveMarkStep(from, to, this.mark);
	}

	merge(other: Step): Step | null {
		if (
			other instanceof RemoveMarkStep &&
			other.mark.eq(this.mark) &&
			this.from <= other.to &&
			this.to >= other.from
		)
			return new RemoveMarkStep(
				Math.min(this.from, other.from),
				Math.max(this.to, other.to),
				this.mark
			);
		return null;
	}
}

/**
 * The step that gives back the marks of the inline nodes. One step covers all the nodes in a row
 * that need the same mark, also across text blocks.
 */
function invertMarks(
	doc: Node,
	{ from, to }: { from: number; to: number },
	read: (node: Node, remove: (mark: Mark) => void, add: (mark: Mark) => void) => void
): Step {
	type Run = { add: boolean; mark: Mark; from: number; to: number };
	const runs: Run[] = [];
	let open: Run[] = [];
	doc.nodesBetween(from, to, (node, pos) => {
		if (!node.isInline || !node.isAtom) return;
		const next: Run[] = [];
		const need = (add: boolean) => (mark: Mark) => {
			let run = open.find((other) => other.add == add && other.mark.eq(mark));
			if (!run) runs.push((run = { add, mark, from: Math.max(from, pos), to }));
			run.to = Math.min(to, pos + node.nodeSize);
			next.push(run);
		};
		read(node, need(false), need(true));
		open = next;
	});
	const steps = runs.map(
		(run) => new (run.add ? AddMarkStep : RemoveMarkStep)(run.from, run.to, run.mark)
	);
	return steps.length == 1 ? steps[0] : new MarkSetStep(steps);
}

class MarkSetStep extends Step {
	constructor(readonly steps: readonly (AddMarkStep | RemoveMarkStep)[]) {
		super();
	}

	get stepType() {
		return 'markSet';
	}

	apply(doc: Node) {
		for (const step of this.steps) {
			const result = step.apply(doc);
			if (!result.doc) return result;
			doc = result.doc;
		}
		return new StepResult(doc, null);
	}

	invert(doc: Node): Step {
		const steps: (AddMarkStep | RemoveMarkStep)[] = [];
		for (const step of this.steps) {
			const inv = step.invert(doc);
			if (inv instanceof MarkSetStep) inv.steps.forEach((s) => steps.push(s));
			else steps.push(inv as AddMarkStep | RemoveMarkStep);
		}
		return new MarkSetStep(steps);
	}

	map(mapping: Mappable) {
		const result: (AddMarkStep | RemoveMarkStep)[] = [];
		for (const step of this.steps) {
			const mapped = step.map(mapping);
			if (mapped) result.push(mapped as AddMarkStep | RemoveMarkStep);
		}
		return result.length ? new MarkSetStep(result) : null;
	}
}

export class AddNodeMarkStep extends Step {
	constructor(
		readonly pos: number,
		readonly mark: Mark
	) {
		super();
	}

	get stepType() {
		return 'addNodeMark';
	}

	apply(doc: Node) {
		const node = doc.nodeAt(this.pos);
		if (!node) return StepResult.fail("No node at mark step's position");
		const updated = node.type.create(node.attrs, null, this.mark.addToSet(node.marks));
		return StepResult.fromReplace(
			doc,
			this.pos,
			this.pos + 1,
			new Slice(Fragment.from(updated), 0, node.isLeaf ? 0 : 1)
		);
	}

	invert(doc: Node): Step {
		const node = doc.nodeAt(this.pos);
		if (node) {
			const newSet = this.mark.addToSet(node.marks);
			if (newSet.length == node.marks.length) {
				for (let i = 0; i < node.marks.length; i++)
					if (!node.marks[i].isInSet(newSet)) return new AddNodeMarkStep(this.pos, node.marks[i]);
				return new AddNodeMarkStep(this.pos, this.mark);
			}
		}
		return new RemoveNodeMarkStep(this.pos, this.mark);
	}

	map(mapping: Mappable): Step | null {
		const pos = mapping.mapResult(this.pos, 1);
		return pos.deletedAfter ? null : new AddNodeMarkStep(pos.pos, this.mark);
	}
}

export class RemoveNodeMarkStep extends Step {
	constructor(
		readonly pos: number,
		readonly mark: Mark
	) {
		super();
	}

	get stepType() {
		return 'removeNodeMark';
	}

	apply(doc: Node) {
		const node = doc.nodeAt(this.pos);
		if (!node) return StepResult.fail("No node at mark step's position");
		const updated = node.type.create(node.attrs, null, this.mark.removeFromSet(node.marks));
		return StepResult.fromReplace(
			doc,
			this.pos,
			this.pos + 1,
			new Slice(Fragment.from(updated), 0, node.isLeaf ? 0 : 1)
		);
	}

	invert(doc: Node): Step {
		const node = doc.nodeAt(this.pos);
		if (!node || !this.mark.isInSet(node.marks)) return this;
		return new AddNodeMarkStep(this.pos, this.mark);
	}

	map(mapping: Mappable): Step | null {
		const pos = mapping.mapResult(this.pos, 1);
		return pos.deletedAfter ? null : new RemoveNodeMarkStep(pos.pos, this.mark);
	}
}
