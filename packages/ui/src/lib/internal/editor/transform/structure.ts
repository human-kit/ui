import {
	Slice,
	Fragment,
	type NodeRange,
	type NodeType,
	type Node,
	type Mark,
	type Attrs,
	type ContentMatch
} from '../model/index.js';

import type { Transform } from './transform.js';
import { ReplaceStep, ReplaceAroundStep } from './replace-step.js';
import { clearIncompatible } from './mark.js';

function canCut(node: Node, start: number, end: number) {
	return (
		(start == 0 || node.canReplace(start, node.childCount)) &&
		(end == node.childCount || node.canReplace(0, end))
	);
}

export function liftTarget(range: NodeRange): number | null {
	const parent = range.parent;
	const content = parent.content.cutByIndex(range.startIndex, range.endIndex);
	for (let depth = range.depth, contentBefore = 0, contentAfter = 0; ; --depth) {
		const node = range.$from.node(depth);
		const index = range.$from.index(depth) + contentBefore;
		const endIndex = range.$to.indexAfter(depth) - contentAfter;
		if (depth < range.depth && node.canReplace(index, endIndex, content)) return depth;
		if (depth == 0 || node.type.spec.isolating || !canCut(node, index, endIndex)) break;
		if (index) contentBefore = 1;
		if (endIndex < node.childCount) contentAfter = 1;
	}
	return null;
}

export function lift(tr: Transform, range: NodeRange, target: number) {
	const { $from, $to, depth } = range;

	const gapStart = $from.before(depth + 1);
	const gapEnd = $to.after(depth + 1);
	let start = gapStart;
	let end = gapEnd;

	let before = Fragment.empty;
	let openStart = 0;
	for (let d = depth, splitting = false; d > target; d--)
		if (splitting || $from.index(d) > 0) {
			splitting = true;
			before = Fragment.from($from.node(d).copy(before));
			openStart++;
		} else {
			start--;
		}
	let after = Fragment.empty;
	let openEnd = 0;
	for (let d = depth, splitting = false; d > target; d--)
		if (splitting || $to.after(d + 1) < $to.end(d)) {
			splitting = true;
			after = Fragment.from($to.node(d).copy(after));
			openEnd++;
		} else {
			end++;
		}

	tr.step(
		new ReplaceAroundStep(
			start,
			end,
			gapStart,
			gapEnd,
			new Slice(before.append(after), openStart, openEnd),
			before.size - openStart,
			true
		)
	);
}

export function findWrapping(
	range: NodeRange,
	nodeType: NodeType,
	attrs: Attrs | null = null,
	innerRange = range
): { type: NodeType; attrs: Attrs | null }[] | null {
	const around = findWrappingOutside(range, nodeType);
	const inner = around && findWrappingInside(innerRange, nodeType);
	if (!inner) return null;
	return (around!.map(withAttrs) as { type: NodeType; attrs: Attrs | null }[])
		.concat({ type: nodeType, attrs })
		.concat(inner.map(withAttrs));
}

function withAttrs(type: NodeType) {
	return { type, attrs: null };
}

function findWrappingOutside(range: NodeRange, type: NodeType) {
	const { parent, startIndex, endIndex } = range;
	const around = parent.contentMatchAt(startIndex).findWrapping(type);
	if (!around) return null;
	const outer = around.length ? around[0] : type;
	return parent.canReplaceWith(startIndex, endIndex, outer) ? around : null;
}

function findWrappingInside(range: NodeRange, type: NodeType) {
	const { parent, startIndex, endIndex } = range;
	const inner = parent.child(startIndex);
	const inside = type.contentMatch.findWrapping(inner.type);
	if (!inside) return null;
	const lastType = inside.length ? inside[inside.length - 1] : type;
	let innerMatch: ContentMatch | null = lastType.contentMatch;
	for (let i = startIndex; innerMatch && i < endIndex; i++)
		innerMatch = innerMatch.matchType(parent.child(i).type);
	if (!innerMatch || !innerMatch.validEnd) return null;
	return inside;
}

export function wrap(
	tr: Transform,
	range: NodeRange,
	wrappers: readonly { type: NodeType; attrs?: Attrs | null }[]
) {
	let content = Fragment.empty;
	for (let i = wrappers.length - 1; i >= 0; i--) {
		if (content.size) {
			const match = wrappers[i].type.contentMatch.matchFragment(content);
			if (!match || !match.validEnd)
				throw new RangeError(
					'Wrapper type given to Transform.wrap does not form valid content of its parent wrapper'
				);
		}
		content = Fragment.from(wrappers[i].type.create(wrappers[i].attrs, content));
	}

	const start = range.start;
	const end = range.end;
	tr.step(
		new ReplaceAroundStep(start, end, start, end, new Slice(content, 0, 0), wrappers.length, true)
	);
}

export function setBlockType(
	tr: Transform,
	from: number,
	to: number,
	type: NodeType,
	attrs: Attrs | null | ((oldNode: Node) => Attrs)
) {
	if (!type.isTextblock) throw new RangeError('Type given to setBlockType should be a textblock');
	const mapFrom = tr.steps.length;
	tr.doc.nodesBetween(from, to, (node, pos) => {
		const attrsHere = typeof attrs == 'function' ? attrs(node) : attrs;
		if (
			node.isTextblock &&
			!node.hasMarkup(type, attrsHere) &&
			canChangeType(tr.doc, tr.mapping.slice(mapFrom).map(pos), type)
		) {
			let convertNewlines = null;
			if (type.schema.linebreakReplacement) {
				const pre = type.whitespace == 'pre';
				const supportLinebreak = !!type.contentMatch.matchType(type.schema.linebreakReplacement);
				if (pre && !supportLinebreak) convertNewlines = false;
				else if (!pre && supportLinebreak) convertNewlines = true;
			}
			// Ensure all markup that isn't allowed in the new node type is cleared
			if (convertNewlines === false) replaceLinebreaks(tr, node, pos, mapFrom);
			clearIncompatible(
				tr,
				tr.mapping.slice(mapFrom).map(pos, 1),
				type,
				undefined,
				convertNewlines === null
			);
			const mapping = tr.mapping.slice(mapFrom);
			const startM = mapping.map(pos, 1);
			const endM = mapping.map(pos + node.nodeSize, 1);
			tr.step(
				new ReplaceAroundStep(
					startM,
					endM,
					startM + 1,
					endM - 1,
					new Slice(Fragment.from(type.create(attrsHere, null, node.marks)), 0, 0),
					1,
					true
				)
			);
			if (convertNewlines === true) replaceNewlines(tr, node, pos, mapFrom);
			return false;
		}
	});
}

function replaceNewlines(tr: Transform, node: Node, pos: number, mapFrom: number) {
	node.forEach((child, offset) => {
		if (child.isText) {
			let m;
			const newline = /\r?\n|\r/g;
			while ((m = newline.exec(child.text!))) {
				const start = tr.mapping.slice(mapFrom).map(pos + 1 + offset + m.index);
				tr.replaceWith(start, start + 1, node.type.schema.linebreakReplacement!.create());
			}
		}
	});
}

function replaceLinebreaks(tr: Transform, node: Node, pos: number, mapFrom: number) {
	node.forEach((child, offset) => {
		if (child.type == child.type.schema.linebreakReplacement) {
			const start = tr.mapping.slice(mapFrom).map(pos + 1 + offset);
			tr.replaceWith(start, start + 1, node.type.schema.text('\n'));
		}
	});
}

function canChangeType(doc: Node, pos: number, type: NodeType) {
	const $pos = doc.resolve(pos);
	const index = $pos.index();
	return $pos.parent.canReplaceWith(index, index + 1, type);
}

export function setNodeMarkup(
	tr: Transform,
	pos: number,
	type: NodeType | undefined | null,
	attrs: Attrs | null,
	marks: readonly Mark[] | undefined
) {
	const node = tr.doc.nodeAt(pos);
	if (!node) throw new RangeError('No node at given position');
	if (!type) type = node.type;
	const newNode = type.create(attrs, null, marks || node.marks);
	if (node.isLeaf) return tr.replaceWith(pos, pos + node.nodeSize, newNode);

	if (!type.validContent(node.content))
		throw new RangeError('Invalid content for node type ' + type.name);

	tr.step(
		new ReplaceAroundStep(
			pos,
			pos + node.nodeSize,
			pos + 1,
			pos + node.nodeSize - 1,
			new Slice(Fragment.from(newNode), 0, 0),
			1,
			true
		)
	);
}

export function canSplit(
	doc: Node,
	pos: number,
	depth = 1,
	typesAfter?: (null | { type: NodeType; attrs?: Attrs | null })[]
): boolean {
	const $pos = doc.resolve(pos);
	const base = $pos.depth - depth;
	const innerType = (typesAfter && typesAfter[typesAfter.length - 1]) || $pos.parent;
	if (
		base < 0 ||
		$pos.parent.type.spec.isolating ||
		!$pos.parent.canReplace($pos.index(), $pos.parent.childCount) ||
		!innerType.type.validContent(
			$pos.parent.content.cutByIndex($pos.index(), $pos.parent.childCount)
		)
	)
		return false;
	for (let d = $pos.depth - 1, i = depth - 2; d > base; d--, i--) {
		const node = $pos.node(d);
		const index = $pos.index(d);
		if (node.type.spec.isolating) return false;
		let rest = node.content.cutByIndex(index, node.childCount);
		const overrideChild = typesAfter && typesAfter[i + 1];
		if (overrideChild) rest = rest.replaceChild(0, overrideChild.type.create(overrideChild.attrs));
		const after = (typesAfter && typesAfter[i]) || node;
		if (!node.canReplace(index + 1, node.childCount) || !after.type.validContent(rest))
			return false;
	}
	const index = $pos.indexAfter(base);
	const baseType = typesAfter && typesAfter[0];
	return $pos
		.node(base)
		.canReplaceWith(index, index, baseType ? baseType.type : $pos.node(base + 1).type);
}

export function split(
	tr: Transform,
	pos: number,
	depth = 1,
	typesAfter?: (null | { type: NodeType; attrs?: Attrs | null })[]
) {
	const $pos = tr.doc.resolve(pos);
	let before = Fragment.empty;
	let after = Fragment.empty;
	for (let d = $pos.depth, e = $pos.depth - depth, i = depth - 1; d > e; d--, i--) {
		before = Fragment.from($pos.node(d).copy(before));
		const typeAfter = typesAfter && typesAfter[i];
		after = Fragment.from(
			typeAfter ? typeAfter.type.create(typeAfter.attrs, after) : $pos.node(d).copy(after)
		);
	}
	tr.step(new ReplaceStep(pos, pos, new Slice(before.append(after), depth, depth), true));
}

export function canJoin(doc: Node, pos: number): boolean {
	const $pos = doc.resolve(pos);
	const index = $pos.index();
	return joinable($pos.nodeBefore, $pos.nodeAfter) && $pos.parent.canReplace(index, index + 1);
}

function canAppendWithSubstitutedLinebreaks(a: Node, b: Node) {
	if (!b.content.size) a.type.compatibleContent(b.type);
	let match: ContentMatch | null = a.contentMatchAt(a.childCount);
	const { linebreakReplacement } = a.type.schema;
	for (let i = 0; i < b.childCount; i++) {
		const child = b.child(i);
		const type = child.type == linebreakReplacement ? a.type.schema.nodes.text : child.type;
		match = match.matchType(type);
		if (!match) return false;
		if (!a.type.allowsMarks(child.marks)) return false;
	}
	return match.validEnd;
}

function joinable(a: Node | null, b: Node | null) {
	return !!(a && b && !a.isLeaf && canAppendWithSubstitutedLinebreaks(a, b));
}

export function join(tr: Transform, pos: number, depth: number) {
	let convertNewlines = null;
	const { linebreakReplacement } = tr.doc.type.schema;
	const $before = tr.doc.resolve(pos - depth);
	const beforeType = $before.node().type;
	if (linebreakReplacement && beforeType.inlineContent) {
		const pre = beforeType.whitespace == 'pre';
		const supportLinebreak = !!beforeType.contentMatch.matchType(linebreakReplacement);
		if (pre && !supportLinebreak) convertNewlines = false;
		else if (!pre && supportLinebreak) convertNewlines = true;
	}
	const mapFrom = tr.steps.length;
	if (convertNewlines === false) {
		const $after = tr.doc.resolve(pos + depth);
		replaceLinebreaks(tr, $after.node(), $after.before(), mapFrom);
	}
	if (beforeType.inlineContent)
		clearIncompatible(
			tr,
			pos + depth - 1,
			beforeType,
			$before.node().contentMatchAt($before.index()),
			convertNewlines == null
		);
	const mapping = tr.mapping.slice(mapFrom);
	const start = mapping.map(pos - depth);
	tr.step(new ReplaceStep(start, mapping.map(pos + depth, -1), Slice.empty, true));
	if (convertNewlines === true) {
		const $full = tr.doc.resolve(start);
		replaceNewlines(tr, $full.node(), $full.before(), tr.steps.length);
	}
	return tr;
}

export function insertPoint(doc: Node, pos: number, nodeType: NodeType): number | null {
	const $pos = doc.resolve(pos);
	if ($pos.parent.canReplaceWith($pos.index(), $pos.index(), nodeType)) return pos;

	if ($pos.parentOffset == 0)
		for (let d = $pos.depth - 1; d >= 0; d--) {
			const index = $pos.index(d);
			if ($pos.node(d).canReplaceWith(index, index, nodeType)) return $pos.before(d + 1);
			if (index > 0) return null;
		}
	if ($pos.parentOffset == $pos.parent.content.size)
		for (let d = $pos.depth - 1; d >= 0; d--) {
			const index = $pos.indexAfter(d);
			if ($pos.node(d).canReplaceWith(index, index, nodeType)) return $pos.after(d + 1);
			if (index < $pos.node(d).childCount) return null;
		}
	return null;
}

export function dropPoint(doc: Node, pos: number, slice: Slice): number | null {
	const $pos = doc.resolve(pos);
	if (!slice.content.size) return pos;
	let content = slice.content;
	for (let i = 0; i < slice.openStart; i++) content = content.firstChild!.content;
	for (let pass = 1; pass <= (slice.openStart == 0 && slice.size ? 2 : 1); pass++) {
		for (let d = $pos.depth; d >= 0; d--) {
			let bias =
				d == $pos.depth ? 0 : $pos.pos <= ($pos.start(d + 1) + $pos.end(d + 1)) / 2 ? -1 : 1;
			for (let attempt = 0; attempt < 2; attempt++) {
				if (attempt) {
					if (!bias) break;
					bias = -bias;
				}
				const insertPos = $pos.index(d) + (bias > 0 ? 1 : 0);
				const parent = $pos.node(d);
				let fits: boolean | null = false;
				if (pass == 1) {
					fits = parent.canReplace(insertPos, insertPos, content);
				} else {
					const wrapping = parent.contentMatchAt(insertPos).findWrapping(content.firstChild!.type);
					fits = wrapping && parent.canReplaceWith(insertPos, insertPos, wrapping[0]);
				}
				if (fits) return bias == 0 ? $pos.pos : bias < 0 ? $pos.before(d + 1) : $pos.after(d + 1);
			}
		}
	}
	return null;
}
