import { type Mark, type MarkType, Slice, Fragment, type NodeType } from '../model/index.js';

import type { Step } from './step.js';
import type { Transform } from './transform.js';
import { AddMarkStep, RemoveMarkStep } from './mark-step.js';
import { ReplaceStep } from './replace-step.js';

/** One step for the range: it leaves the nodes that have the mark, or cannot have it. */
export function addMark(tr: Transform, from: number, to: number, mark: Mark) {
	let start = -1;
	let end = -1;
	tr.doc.nodesBetween(from, to, (node, pos, parent) => {
		if (node.isInline && !mark.isInSet(node.marks) && parent!.type.allowsMarkType(mark.type)) {
			if (start < 0) start = Math.max(pos, from);
			end = Math.min(pos + node.nodeSize, to);
		}
	});
	if (start >= 0) tr.step(new AddMarkStep(start, end, mark));
}

/** One step for each different mark that the nodes in the range have. */
export function removeMark(tr: Transform, from: number, to: number, mark?: Mark | MarkType | null) {
	const found: { mark: Mark; from: number; to: number }[] = [];
	tr.doc.nodesBetween(from, to, (node, pos) => {
		if (!node.isInline || !node.isAtom) return;
		for (const own of node.marks) {
			if (mark && ('rank' in mark ? own.type != mark : !own.eq(mark))) continue;
			let run = found.find((other) => other.mark.eq(own));
			if (!run) found.push((run = { mark: own, from: Math.max(pos, from), to }));
			run.to = Math.min(pos + node.nodeSize, to);
		}
	});
	for (const run of found) tr.step(new RemoveMarkStep(run.from, run.to, run.mark));
}

export function clearIncompatible(
	tr: Transform,
	pos: number,
	parentType: NodeType,
	match = parentType.contentMatch,
	clearNewlines = true
) {
	const node = tr.doc.nodeAt(pos)!;
	const replSteps: Step[] = [];
	let cur = pos + 1;
	for (let i = 0; i < node.childCount; i++) {
		const child = node.child(i);
		const end = cur + child.nodeSize;
		const allowed = match.matchType(child.type);
		if (!allowed) {
			replSteps.push(new ReplaceStep(cur, end, Slice.empty));
		} else {
			match = allowed;
			for (let j = 0; j < child.marks.length; j++)
				if (!parentType.allowsMarkType(child.marks[j].type))
					tr.step(new RemoveMarkStep(cur, end, child.marks[j]));

			if (clearNewlines && child.isText && parentType.whitespace != 'pre') {
				let m;
				const newline = /\r?\n|\r/g;
				let slice;
				while ((m = newline.exec(child.text!))) {
					if (!slice)
						slice = new Slice(
							Fragment.from(parentType.schema.text(' ', parentType.allowedMarks(child.marks))),
							0,
							0
						);
					replSteps.push(new ReplaceStep(cur + m.index, cur + m.index + m[0].length, slice));
				}
			}
		}
		cur = end;
	}
	if (!match.validEnd) {
		const fill = match.fillBefore(Fragment.empty, true);
		tr.replace(cur, cur, new Slice(fill!, 0, 0));
	}
	for (let i = replSteps.length - 1; i >= 0; i--) tr.step(replSteps[i]);
}
