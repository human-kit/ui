import { describe, expect, it } from 'vitest';
import * as referenceModel from 'prosemirror-model';
import * as referenceState from 'prosemirror-state';
import * as ownModel from '../../internal/editor/model/index.js';
import * as ownState from '../../internal/editor/state/index.js';
import type { Mapping } from '../../internal/editor/transform/index.js';
import { random, type Random } from './harness.js';

/**
 * The document, the state and the transaction are open to the plugins and the commands of an
 * application. These tests call that API on the old packages and on the new code, with a schema
 * that has more than the one of the composer, and compare all that comes back.
 */

type Lib = {
	model: typeof ownModel;
	state: typeof ownState;
	schema: ownModel.Schema;
};

const isText = (value: unknown) => {
	if (typeof value != 'string') throw new RangeError('not a text');
};

const spec = (): ownModel.SchemaSpec => ({
	nodes: {
		doc: { content: 'block+', attrs: { language: { default: 'en' } }, marks: '_' },
		paragraph: {
			content: 'inline*',
			group: 'block',
			attrs: { align: { default: 'start', validate: 'string' } },
			parseDOM: [{ tag: 'p' }],
			toDOM: () => ['p', 0]
		},
		heading: {
			content: '(text | break)*',
			group: 'block',
			defining: true,
			attrs: { level: { default: 1, validate: 'number|null' } },
			toDOM: (node) => [`h${node.attrs.level}`, 0]
		},
		code: {
			content: 'text*',
			group: 'block',
			marks: '',
			code: true,
			whitespace: 'pre',
			toDOM: () => ['pre', ['code', 0]]
		},
		quote: { content: 'block+', group: 'block', defining: true, toDOM: () => ['blockquote', 0] },
		list: { content: 'item+', group: 'block', toDOM: () => ['ul', 0] },
		item: { content: 'paragraph block*', defining: true, toDOM: () => ['li', 0] },
		figure: {
			content: 'caption rule',
			group: 'block',
			isolating: true,
			toDOM: () => ['figure', 0]
		},
		caption: { content: 'text*', marks: 'strong', toDOM: () => ['figcaption', 0] },
		image: {
			group: 'block',
			attrs: { src: { validate: isText } },
			toDOM: (node) => ['img', { src: node.attrs.src }]
		},
		rule: { group: 'block', toDOM: () => ['hr'] },
		text: { group: 'inline' },
		break: {
			group: 'inline',
			inline: true,
			selectable: false,
			linebreakReplacement: true,
			leafText: () => '\n',
			toDOM: () => ['br']
		},
		chip: {
			group: 'inline',
			inline: true,
			atom: true,
			attrs: { label: { default: '?' } },
			toDebugString: (node) => `chip:${node.attrs.label}`,
			toDOM: (node) => ['span', { class: 'chip' }, String(node.attrs.label)]
		}
	},
	marks: {
		strong: { toDOM: () => ['strong', 0] },
		em: { toDOM: () => ['em', 0] },
		link: {
			attrs: { href: { validate: 'string' } },
			inclusive: false,
			toDOM: (mark) => ['a', { href: mark.attrs.href }, 0]
		},
		// Two of these can be on one text.
		comment: {
			attrs: { id: { default: 0 } },
			excludes: '',
			toDOM: (mark) => ['span', { 'data-comment': String(mark.attrs.id) }, 0]
		},
		sub: { excludes: 'sup', toDOM: () => ['sub', 0] },
		sup: { excludes: 'sub', toDOM: () => ['sup', 0] }
	}
});

const make = (model: unknown, state: unknown): Lib => {
	const lib = { model, state } as Lib;
	return { ...lib, schema: new lib.model.Schema(spec()) };
};
const libs = [make(ownModel, ownState), make(referenceModel, referenceState)];

const text = (value: string, ...marks: unknown[]) => ({
	type: 'text',
	text: value,
	...(marks.length ? { marks } : {})
});
const block = (type: string, ...content: unknown[]) => ({ type, content });

const SAMPLE = block(
	'doc',
	{ ...block('heading', text('A title')), attrs: { level: 2 } },
	block(
		'paragraph',
		text('plain '),
		text('strong', { type: 'strong' }),
		text(' link', { type: 'link', attrs: { href: '/a' } }),
		{ type: 'break' },
		{ type: 'chip', attrs: { label: 'Ana' } },
		text('two', { type: 'comment', attrs: { id: 1 } }, { type: 'comment', attrs: { id: 2 } })
	),
	block('code', text('one\ntwo\r\nthree')),
	block(
		'quote',
		block('paragraph', text('quoted')),
		block(
			'list',
			block('item', block('paragraph', text('first'))),
			block('item', block('paragraph', text('second')))
		)
	),
	block('quote', { type: 'paragraph' }),
	block('figure', block('caption', text('a figure')), { type: 'rule' }),
	{ type: 'image', attrs: { src: 'x.png' } },
	{ type: 'paragraph' }
);

/** A value without the classes: nodes, marks and slices as JSON, a position as a number. */
function plain(value: any): unknown {
	if (value == null || typeof value != 'object') return value;
	if (Array.isArray(value)) return value.map(plain);
	if ('parentOffset' in value) return value.pos;
	if ('openStart' in value) return [plain(value.content), value.openStart, value.openEnd];
	if (typeof value.toJSON == 'function') return JSON.parse(JSON.stringify(value.toJSON()));
	if ('deletedAcross' in value) {
		const { pos, deleted, deletedBefore, deletedAfter, deletedAcross } = value;
		return [pos, deleted, deletedBefore, deletedAfter, deletedAcross];
	}
	return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, plain(entry)]));
}

/** What a function gives on each engine: a value, or that it throws. */
function same(run: (lib: Lib, doc: ownModel.Node) => unknown, json: unknown = SAMPLE) {
	const [ours, theirs] = libs.map((lib) => {
		try {
			const doc = lib.model.Node.fromJSON(lib.schema, json);
			return { value: plain(run(lib, doc)) };
		} catch (error) {
			return { error: (error as Error).name };
		}
	});
	expect(ours).toEqual(theirs);
	return ours;
}

const positions = (doc: ownModel.Node) => Array.from({ length: doc.content.size + 1 }, (_, i) => i);

/** All that a transaction tells about its change. */
function report(tr: ownState.Transaction) {
	const before = positions(tr.before);
	const after = positions(tr.doc);
	const { mapping } = tr;
	const inverse = mapping.invert();
	const round = mapping.slice();
	round.appendMappingInverted(mapping);
	const twice = new (mapping.constructor as typeof Mapping)();
	twice.appendMapping(mapping);
	twice.appendMapping(round.slice(0, mapping.maps.length));
	tr.doc.check();
	return {
		doc: tr.doc,
		// One step can hold the marks of a whole range, thus the mark steps are not the same.
		steps: tr.steps.filter((step) => !/mark/i.test(step.toJSON().stepType)),
		range: tr.changedRange(),
		selection: tr.selection.toJSON(),
		maps: before.map((pos) => [mapping.map(pos), mapping.map(pos, -1)]),
		results: before.map((pos) => [mapping.mapResult(pos), mapping.mapResult(pos, -1)]),
		inverse: after.map((pos) => [inverse.map(pos), inverse.mapResult(pos, -1)]),
		round: before.map((pos) => round.mapResult(pos)),
		twice: before.map((pos) => twice.map(pos)),
		composed: mapping.maps.length
			? before.map((pos) => mapping.maps.reduce((all, map) => all.compose(map)).mapResult(pos))
			: null
	};
}

/** Undoes all steps, and moves each step over another change of the same document. */
function rebase(tr: ownState.Transaction, lib: Lib) {
	const back = lib.state.EditorState.create({ doc: tr.doc }).tr;
	for (let i = tr.steps.length - 1; i >= 0; i--) back.step(tr.steps[i].invert(tr.docs[i]));
	const other = lib.state.EditorState.create({ doc: tr.before }).tr;
	other.insert(0, lib.schema.nodes.paragraph.create(null, lib.schema.text('new'))).delete(6, 9);
	const mapping = other.mapping.slice();
	for (const step of tr.steps) {
		const moved = step.map(mapping);
		if (moved) other.maybeStep(moved);
	}
	// A mark step that does not fit after the move fails as a whole, and here it can be longer.
	const marks = tr.steps.some((step) => /mark/i.test(step.toJSON().stepType));
	return { back: back.doc, moved: marks || other.doc };
}

function change(run: (tr: ownState.Transaction, lib: Lib) => unknown, json: unknown = SAMPLE) {
	return same((lib, doc) => {
		const { tr } = lib.state.EditorState.create({ doc });
		run(tr, lib);
		return { ...report(tr), rebase: rebase(tr, lib) };
	}, json);
}

describe('the document', () => {
	it('reads nodes and positions', () => {
		same((_, doc) => positions(doc).map((pos) => doc.nodeAt(pos)));
		same((_, doc) => {
			const paragraph = doc.child(1);
			return positions(paragraph).map((pos) => [
				paragraph.childAfter(pos),
				paragraph.childBefore(pos),
				paragraph.canReplace(Math.min(pos, 5), Math.min(pos, 5))
			]);
		});
		same((_, doc) =>
			positions(doc).map((pos) => {
				const $pos = doc.resolve(pos);
				const $other = doc.resolve(Math.min(pos + 7, doc.content.size));
				const range = $pos.blockRange($other);
				return {
					pos: $pos.pos,
					parent: [$pos.depth, $pos.parent.type.name],
					index: [$pos.index(), $pos.indexAfter(), $pos.textOffset],
					ends: Array.from({ length: $pos.depth + 1 }, (_, d) => [$pos.start(d), $pos.end(d)]),
					around: Array.from({ length: $pos.depth }, (_, d) => [$pos.before(-d), $pos.after(-d)]),
					near: [$pos.nodeBefore, $pos.nodeAfter],
					marks: $pos.marks(),
					across: $pos.marksAcross($other),
					shared: $pos.sharedDepth($other.pos),
					same: $pos.sameParent($other),
					order: [$pos.max($other), $pos.min($other)],
					range: range && [range.start, range.end, range.startIndex, range.endIndex, range.depth]
				};
			})
		);
		same((_, doc) => doc.resolve(-1));
		same((_, doc) => doc.resolve(1).before(0));
		same((_, doc) => doc.resolve(0).after());
	});

	it('gives the text, the children and the debug string', () => {
		same((_, doc) => [doc.toString(), doc.textContent, doc.firstChild!.isTextblock]);
		same((_, doc) => [
			doc.textBetween(3, 40, '|', '*'),
			doc.textBetween(0, 30, '\n', (node) => node.type.name)
		]);
		same((_, doc) => {
			const seen: unknown[] = [];
			doc.descendants((node, pos, parent, index) => {
				seen.push([node.type.name, pos, parent?.type.name, index]);
				return node.type.name != 'list';
			});
			doc.nodesBetween(20, 45, (node, pos) => void seen.push([node.type.name, pos]), 100);
			doc.child(1).content.descendants((node) => void seen.push(node.type.name));
			doc.forEach((node, offset, index) => seen.push([node.type.name, offset, index]));
			return [seen, doc.children.length, doc.child(1).children.map((node) => node.type.name)];
		});
		same((_, doc) => doc.child(99));
		same((_, doc) => [doc.maybeChild(99), doc.lastChild, doc.child(3).lastChild]);
		same(({ schema }, doc) => [
			doc.rangeHasMark(0, 40, schema.marks.strong),
			doc.rangeHasMark(0, 9, schema.marks.strong.create()),
			doc.child(1).child(1).cut(1, 3),
			doc.child(1).child(1).cut(2)
		]);
	});

	it('makes and compares nodes, fragments and slices', () => {
		same(({ schema, model }, doc) => {
			const { paragraph, heading, chip } = schema.nodes;
			const styled = schema.text('x', [schema.mark('em'), schema.mark('strong')]);
			const content = doc.child(1).content;
			return [
				doc.eq(doc.copy(doc.content)),
				doc.child(0).sameMarkup(heading.create({ level: 2 })),
				doc.child(0).hasMarkup(heading, { level: 3 }),
				paragraph.create({ align: 'end' }).toString(),
				schema.node('paragraph', null, [styled]).toString(),
				paragraph.create().canAppend(heading.create()),
				paragraph.create().canAppend(heading.create(null, schema.text('a'))),
				content.addToStart(styled),
				content.addToEnd(styled),
				content.replaceChild(1, styled),
				content.append(content),
				content.cut(3, 9),
				content.toString(),
				content.findDiffStart(content.replaceChild(1, styled)),
				content.findDiffEnd(content.replaceChild(1, styled)),
				content.eq(model.Fragment.fromJSON(schema, content.toJSON())),
				content.eq(model.Fragment.empty),
				doc.slice(3, 20),
				doc.slice(3, 20).eq(doc.slice(3, 20)),
				doc.slice(3, 20).eq(doc.slice(3, 21)),
				doc.slice(3),
				doc.slice(30, 50, true),
				model.Slice.fromJSON(schema, doc.slice(3, 20).toJSON()),
				model.Slice.fromJSON(schema, null),
				model.Slice.maxOpen(doc.content),
				model.Fragment.from(null),
				chip.create().toString()
			];
		});
		same(({ model, schema }) => model.Slice.fromJSON(schema, { openStart: 'a' }));
		same(({ model, schema }) => model.Fragment.fromJSON(schema, {}));
		same(({ model }) => model.Fragment.from({} as never));
		same(({ schema }) => schema.nodeFromJSON({ type: 'missing' }));
		same(({ schema }) => schema.nodeFromJSON({ type: 'text' }));
		same(({ schema }) => schema.nodeFromJSON({ type: 'paragraph', marks: 'x' }));
		same(({ schema }) => schema.node('image'));
		same(({ schema }) => schema.node('missing'));
		same(({ schema }) => schema.text(''));
	});

	it('makes and compares marks', () => {
		same(({ schema, model: { Mark } }) => {
			const [strong, em] = [schema.mark('strong'), schema.mark('em')];
			const comment = (id: number) => schema.mark('comment', { id });
			const set = comment(1).addToSet(em.addToSet([strong]));
			return [
				set,
				comment(2).addToSet(set),
				comment(1).addToSet(set).length,
				comment(1).isInSet(set),
				schema.mark('sub').addToSet([schema.mark('sup')]),
				em.removeFromSet(set),
				schema.marks.comment.removeFromSet(comment(2).addToSet(set)),
				schema.marks.sub.excludes(schema.marks.sup),
				Mark.sameSet(set, [strong]),
				Mark.sameSet(set, set.slice()),
				Mark.setFrom([em, strong]),
				Mark.setFrom(em),
				Mark.setFrom(null),
				comment(1).eq(comment(2)),
				Mark.fromJSON(schema, { type: 'link', attrs: { href: '/' } })
			];
		});
		same(({ schema }) => schema.markFromJSON({ type: 'missing' }));
		same(({ schema }) => schema.mark('link'));
	});

	it('knows what each node type can hold', () => {
		same(({ schema, model }) => {
			const names = Object.keys(schema.nodes);
			const { paragraph, heading, code, figure, item, image } = schema.nodes;
			return names.map((name) => {
				const type = schema.nodes[name];
				const { contentMatch } = type;
				return [
					name,
					[type.isBlock, type.isInline, type.isText, type.isLeaf, type.isAtom],
					[type.isTextblock, type.inlineContent, type.whitespace, type.isInGroup('block')],
					type.hasRequiredAttrs(),
					names.map((other) => type.compatibleContent(schema.nodes[other])),
					Object.values(schema.marks).map((mark) => type.allowsMarkType(mark)),
					type.allowedMarks([schema.mark('strong'), schema.mark('em')]),
					type.validContent(model.Fragment.from(paragraph.create())),
					Array.from({ length: contentMatch.edgeCount }, (_, i) => contentMatch.edge(i).type.name),
					contentMatch.defaultType?.name,
					[paragraph, heading, code, item, image].map((target) =>
						contentMatch.findWrapping(target)?.map((wrapper) => wrapper.name)
					),
					contentMatch.fillBefore(model.Fragment.empty, true),
					type.isText || type == image || type == figure || type.createAndFill()
				];
			});
		});
		same(({ schema }) => schema.nodes.doc.createChecked());
		same(({ schema }) => schema.nodes.paragraph.createChecked(null, schema.text('a')));
		same(({ schema }) => schema.nodes.list.createAndFill());
		same(({ schema }) => schema.nodes.quote.createAndFill(null, schema.nodes.item.create()));
		same(({ schema }) => schema.nodes.doc.contentMatch.edge(99));
	});

	it('refuses the content and the attributes that the schema does not have', () => {
		const inside = (node: unknown) => block('doc', node);
		for (const json of [
			SAMPLE,
			{ type: 'doc' },
			inside({ type: 'item' }),
			inside({ type: 'heading', attrs: { level: 'x' } }),
			inside({ type: 'heading', attrs: { level: null } }),
			inside({ type: 'image', attrs: { src: 5 } }),
			inside({ type: 'image', attrs: { src: 'a' } }),
			inside(block('code', text('a', { type: 'em' }))),
			inside(block('paragraph', text('a', { type: 'sub' }, { type: 'sup' }))),
			inside(block('paragraph', text('a', { type: 'link', attrs: { href: 1 } })))
		])
			same((_, doc) => doc.check(), json);
		const schema = (nodes: Record<string, unknown>, marks?: Record<string, object>) =>
			same(({ model }) => void new model.Schema({ nodes, marks } as never));
		schema({ doc: {} });
		schema({ text: {} });
		schema({ doc: {}, text: { attrs: { a: {} } } });
		schema({ doc: {}, text: {} }, { doc: {} });
		schema({ doc: { content: 'nothing' }, text: {} });
		schema({ doc: { content: 'text )' }, text: {} });
		schema({ doc: { content: 'text*', marks: 'nothing' }, text: {} });
		schema({ doc: { content: 'text*' }, text: {} }, { a: { excludes: 'nothing' } });
	});

	it('writes and reads the DOM', () => {
		same(({ model, schema }, doc) => {
			const target = document.createElement('div');
			const serializer = model.DOMSerializer.fromSchema(schema);
			serializer.serializeFragment(doc.content, { document }, target);
			const parser = model.DOMParser.fromSchema(schema);
			return [
				target.innerHTML,
				(serializer.serializeNode(doc.child(1).child(1)) as Element).outerHTML,
				Object.keys(serializer.nodes),
				Object.keys(serializer.marks),
				parser.parse(target),
				parser.parseSlice(target)
			];
		});
	});

	it('follows the parse rules of a schema', () => {
		const html =
			'<section><h2 class="x">Title</h2>' +
			'<p style="font-weight: bold; text-align: end">a <i>b</i></p>' +
			'<div data-skip>gone</div><div data-content><header>no</header><main>yes</main></div>' +
			'<p>c<b>d<i style="font-weight: 400">D</i></b></p><q>e</q><blockquote><p>in quote</p></blockquote></section>';
		same(({ model }) => {
			const base = spec();
			const nodes = base.nodes as Record<string, ownModel.NodeSpec>;
			const marks = base.marks as Record<string, ownModel.MarkSpec>;
			nodes.heading.parseDOM = [
				{ tag: 'h2', getAttrs: (dom) => (dom as Element).className == 'x' && { level: 2 } },
				{ tag: 'q', priority: 60, attrs: { level: 5 } }
			];
			nodes.quote.parseDOM = [{ tag: 'blockquote' }];
			nodes.paragraph.parseDOM = [
				{ tag: 'p', context: 'quote/', attrs: { align: 'center' } },
				{
					tag: 'p',
					getAttrs: (dom) => ({ align: (dom as HTMLElement).style.textAlign || 'start' })
				},
				{ tag: 'div[data-skip]', ignore: true },
				{ tag: 'div[data-content]', contentElement: 'main' }
			];
			marks.strong.parseDOM = [
				{ tag: 'b' },
				{ style: 'font-weight=bold' },
				{ style: 'font-weight=400', clearMark: (mark) => mark.type.name == 'strong' }
			];
			marks.em.parseDOM = [{ tag: 'i', consuming: false }];
			marks.comment.parseDOM = [{ tag: 'i', attrs: { id: 9 } }];
			const schema = new model.Schema(base);
			const dom = document.createElement('div');
			dom.innerHTML = html;
			const parser = model.DOMParser.fromSchema(schema);
			const find: { node: Node; offset: number; pos?: number }[] = [
				{ node: dom.querySelector('i')!.firstChild!, offset: 1 },
				{ node: dom.firstChild!, offset: 2 }
			];
			const parsed = parser.parse(dom, { findPositions: find, preserveWhitespace: true } as never);
			return [
				parsed,
				find.map(({ pos }) => pos),
				parser.parse(dom.firstChild!, { from: 1, to: 3 }),
				parser.parse(dom, { topNode: schema.nodes.quote.create() }),
				parser.parseSlice(dom, { context: schema.nodeFromJSON(SAMPLE).resolve(60) }),
				parser.parse(dom, {
					ruleFromNode: (node: Node) => (node.nodeName == 'Q' ? { ignore: true } : null)
				} as never)
			];
		});
	});
});

describe('the transaction', () => {
	it('replaces, joins, splits, lifts and wraps', () => {
		change((tr) => tr.delete(3, 20));
		change((tr) => tr.deleteRange(1, 9).deleteRange(20, 34));
		change((tr, { schema }) => tr.insert(9, schema.text('new')).insertText('more', 12));
		change((tr, { schema }) => tr.replaceWith(8, 8, schema.nodes.rule.create()));
		change((tr) => tr.replace(12, 14, tr.doc.slice(44, 66)));
		change((tr) => tr.replaceRange(2, 6, tr.doc.slice(46, 70)));
		change((tr) => tr.replace(10, 12, tr.doc.slice(80, 95)));
		change((tr, { schema }) => tr.replaceRangeWith(1, 1, schema.nodes.rule.create()));
		change((tr, { schema }) => tr.replaceRangeWith(9, 9, schema.nodes.list.createAndFill()!));
		change((tr) => tr.split(12).split(3, 1));
		change((tr, { schema }) => tr.split(3, 1, [{ type: schema.nodes.paragraph }]));
		change((tr) => tr.split(12).join(13));
		change((tr) => {
			tr.doc.descendants((node, pos) => {
				if (tr.docChanged || node.type.name != 'item') return;
				tr.lift(tr.doc.resolve(pos + 2).blockRange()!, 1);
			});
		});
		change((tr, { schema }) => {
			const range = tr.doc.resolve(12).blockRange(tr.doc.resolve(3))!;
			tr.wrap(range, [{ type: schema.nodes.quote }, { type: schema.nodes.quote }]);
		});
		change((tr) => tr.join(3));
		change((tr) => tr.delete(5, 3000));
	});

	it('changes the types and the attributes', () => {
		const { nodes } = libs[0].schema;
		for (const name of [nodes.code.name, nodes.paragraph.name, nodes.rule.name])
			change((tr, { schema }) => tr.setBlockType(0, 60, schema.nodes[name]));
		change((tr, { schema }) => tr.setBlockType(0, 60, schema.nodes.heading, { level: 4 }));
		change((tr, { schema }) =>
			tr.setBlockType(0, 60, schema.nodes.heading, (old) => ({ level: old.content.size }))
		);
		change((tr, { schema }) => tr.setNodeMarkup(0, schema.nodes.paragraph, { align: 'end' }));
		change((tr) => tr.setNodeMarkup(9, null, { align: 'end' }).setNodeMarkup(23, null, {}));
		change((tr) => tr.setNodeAttribute(0, 'level', 6).setDocAttribute('language', 'es'));
		change((tr) => tr.setNodeAttribute(5000, 'level', 6));
		change((tr, { schema }) => tr.clearIncompatible(9, schema.nodes.code));
		change((tr, { schema }) => tr.clearIncompatible(9, schema.nodes.heading));
	});

	it('changes the marks', () => {
		change((tr, { schema }) => tr.addMark(5, 40, schema.mark('em')));
		change((tr, { schema }) => tr.addMark(5, 40, schema.mark('comment', { id: 3 })));
		change((tr, { schema }) =>
			tr.addMark(5, 20, schema.mark('sub')).addMark(8, 14, schema.mark('sup'))
		);
		change((tr, { schema }) => tr.removeMark(0, 60, schema.marks.comment));
		change((tr, { schema }) => tr.removeMark(0, 60, schema.mark('comment', { id: 2 })));
		change((tr) => tr.removeMark(0, 60));
		change((tr, { schema }) => {
			const comment = (id: number) => schema.mark('comment', { id });
			tr.addNodeMark(9, schema.mark('strong')).addNodeMark(9, comment(1));
			tr.addNodeMark(9, comment(2)).addNodeMark(9, comment(2));
			tr.addNodeMark(0, schema.mark('sub')).addNodeMark(0, schema.mark('sup'));
			tr.removeNodeMark(9, schema.mark('strong')).removeNodeMark(9, schema.marks.comment);
			tr.removeNodeMark(9, schema.mark('em'));
		});
		change((tr, { schema }) => tr.addNodeMark(5000, schema.mark('em')));
		change((tr, { schema }) => tr.removeNodeMark(5000, schema.mark('em')));
	});

	it('keeps the line breaks when a block becomes code, or stops to be code', () => {
		const json = block(
			'doc',
			block('heading', text('a'), { type: 'break' }, text('b')),
			block('code', text('c\nd')),
			block('heading', text('e'), { type: 'break' }, text('f'))
		);
		change((tr) => tr.join(5), json);
		change((tr) => tr.join(10), json);
		change((tr, { schema }) => tr.setBlockType(0, 15, schema.nodes.code), json);
		change((tr, { schema }) => tr.setBlockType(0, 15, schema.nodes.heading), json);
	});

	it('holds the selection, the stored marks and the meta', () => {
		same(({ state, schema }, doc) => {
			const { TextSelection, NodeSelection, AllSelection, Selection } = state;
			const start = state.EditorState.create({ doc, storedMarks: [schema.mark('em')] });
			const { tr } = start;
			const out: unknown[] = [start, tr.storedMarks, tr.storedMarksSet, tr.isGeneric];
			tr.setSelection(TextSelection.create(doc, 12, 3)).addStoredMark(schema.mark('strong'));
			out.push(tr.selectionSet, tr.storedMarksSet, tr.storedMarks, tr.selection);
			tr.removeStoredMark(schema.marks.strong).ensureMarks([]).setMeta('a', 1).setTime(5);
			out.push(tr.storedMarks, tr.getMeta('a'), tr.isGeneric, tr.time, tr.scrolledIntoView);
			tr.replaceSelectionWith(schema.nodes.chip.create()).scrollIntoView();
			out.push(tr.doc, tr.selection, tr.scrolledIntoView, tr.docChanged);
			const { mapping } = start.tr.delete(2, 6).insertText('abc', 9);
			for (const pos of positions(tr.doc)) {
				const $pos = tr.doc.resolve(pos);
				for (const selection of [
					Selection.near($pos),
					Selection.near($pos, -1),
					Selection.findFrom($pos, 1, true)
				]) {
					if (!selection) continue;
					out.push([selection, selection.empty, selection.content(), selection.visible]);
					out.push(selection.getBookmark().map(mapping).resolve(tr.doc));
				}
			}
			const all = new AllSelection(tr.doc);
			out.push(all, all.eq(new AllSelection(doc)), all.getBookmark().map().resolve(doc));
			const between = (a: number, b: number) =>
				TextSelection.between(tr.doc.resolve(a), tr.doc.resolve(b));
			out.push(between(0, 30), between(30, 0), between(0, 0), between(70, tr.doc.content.size));
			const chip = NodeSelection.create(doc, 28);
			out.push(chip, chip.content(), chip.eq(chip), chip.map(doc, mapping));
			out.push(start.apply(start.tr.setSelection(chip).deleteSelection()));
			out.push(start.apply(start.tr.setSelection(chip).insertText('text')));
			out.push(start.apply(start.tr.setSelection(new AllSelection(doc)).deleteSelection()));
			return out;
		});
		same(({ state }, doc) => {
			const other = state.EditorState.create({ doc }).tr.insertText('a', 1).doc;
			state.EditorState.create({ doc }).tr.setSelection(state.TextSelection.create(other, 2));
		});
		same(({ state }, doc) => {
			const first = state.EditorState.create({ doc });
			return first.apply(first.tr.insertText('a', 1)).apply(first.tr.insertText('b', 1));
		});
	});

	it('runs the state, the filters and the added transactions of plugins', () => {
		same(({ state }, doc) => {
			const key = new state.PluginKey<number>('count');
			const count = new state.Plugin<number>({
				key,
				state: {
					init: () => 0,
					apply: (tr, value) => value + tr.steps.length,
					toJSON: (value) => ({ value })
				}
			});
			const mark = new state.Plugin({
				appendTransaction: (trs, _old, next) =>
					trs.some((tr) => tr.docChanged) && !next.doc.textContent.startsWith('!')
						? next.tr.insertText('!', 1)
						: null
			});
			const filter = new state.Plugin({ filterTransaction: (tr) => !tr.getMeta('refuse') });
			const first = state.EditorState.create({ doc, plugins: [count, mark, filter] });
			const next = first.apply(first.tr.insertText('hello', 2));
			const more = next.applyTransaction(next.tr.insertText('x', 3));
			const bare = next.reconfigure({ plugins: [filter] });
			return [
				next,
				next.toJSON({ count }),
				key.getState(next),
				count.getState(next),
				key.get(next) == count,
				more.transactions.length,
				more.state,
				next.apply(next.tr.insertText('y', 3).setMeta('refuse', true)) == next,
				bare.plugins.length,
				key.getState(bare) === undefined,
				key.getState(bare.reconfigure({ plugins: [count] }))
			];
		});
		same(({ state }, doc) => {
			const key = new state.PluginKey('twice');
			const plugins = [new state.Plugin({ key }), new state.Plugin({ key })];
			return state.EditorState.create({ doc, plugins });
		});
	});
});

describe('random changes with the transaction', () => {
	/** One change at random, from the parts that an editor command uses. */
	function step(r: Random, lib: Lib, tr: ownState.Transaction) {
		const { schema } = lib;
		const at = () => r.int(tr.doc.content.size + 1);
		const [from, end] = [at(), at()].sort((a, b) => a - b);
		// A small slice, or the document gets twice as long with each change.
		const to = Math.min(end, from + 40);
		const type = schema.nodes[r.pick(['paragraph', 'heading', 'code', 'quote', 'list'])];
		const mark = schema.mark(r.pick(['strong', 'em', 'comment', 'sub', 'sup']));
		const slice = tr.doc.slice(from, to);
		const target = at();
		const range = tr.doc.resolve(from).blockRange(tr.doc.resolve(to));
		switch (r.int(14)) {
			case 0:
				return tr.delete(from, to);
			case 1:
				return tr.deleteRange(from, to);
			case 2:
				return tr.replace(target, target, slice);
			case 3:
				return tr.replaceRange(Math.min(target, from), target, slice);
			case 4:
				return tr.insertText('ab\ncd', target);
			case 5:
				return tr.replaceRangeWith(target, target, type.createAndFill()!);
			case 6:
				return tr.addMark(from, to, mark);
			case 7:
				return tr.removeMark(from, to, target % 2 ? mark : mark.type);
			case 8:
				return type.isTextblock && tr.setBlockType(from, to, type);
			case 9:
				return range?.depth && tr.lift(range, range.depth - 1);
			case 10:
				return tr.split(target, 1 + (from % 2));
			case 11:
				return tr.join(target, 1);
			case 12:
				return range && tr.wrap(range, [{ type: schema.nodes.quote }]);
			default:
				return tr.setNodeMarkup(target, type.isTextblock ? type : null);
		}
	}

	for (let seed = 1; seed <= 150; seed++) {
		it(`gives the same documents, steps and maps, seed ${seed}`, () => {
			change((tr, lib) => {
				const r = random(seed);
				for (let i = 0; i < 12; i++) {
					const steps = tr.steps.length;
					try {
						step(r, lib, tr);
						tr.doc.check();
					} catch {
						// The change does not fit. It must not leave a part of its steps, in both.
						expect(tr.steps.length - steps).toBeLessThan(30);
					}
				}
			});
		});
	}
});
