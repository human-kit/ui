import { describe, expect, it } from 'vitest';
import * as referenceCommands from 'prosemirror-commands';
import * as referenceModel from 'prosemirror-model';
import * as referenceLists from 'prosemirror-schema-list';
import * as referenceState from 'prosemirror-state';
import * as ownCommands from '../../internal/editor/commands.js';
import * as ownLists from '../../internal/editor/lists.js';
import * as ownModel from '../../internal/editor/model/index.js';
import * as ownState from '../../internal/editor/state/index.js';
import type { Command } from '../../internal/editor/state/index.js';

/**
 * Runs each command from each selection of a document, on the old packages and on the new code. The
 * schema is one that an application can give to the composer: it has titled sections, isolating
 * blocks and list items that start with a paragraph.
 */

type Lib = {
	model: typeof ownModel;
	state: typeof ownState;
	commands: typeof ownCommands;
	lists: typeof ownLists;
	schema: ownModel.Schema;
};

const spec: ownModel.SchemaSpec = {
	nodes: {
		doc: { content: 'block+' },
		paragraph: { content: 'inline*', group: 'block' },
		heading: {
			content: 'inline*',
			group: 'block',
			defining: true,
			attrs: { level: { default: 1 } }
		},
		code: { content: 'text*', group: 'block', marks: '', code: true, defining: true },
		quote: { content: 'block+', group: 'block', defining: true },
		section: { content: 'heading block*', group: 'block' },
		box: { content: 'block+', group: 'block', isolating: true },
		list: { content: 'item+', group: 'block', attrs: { start: { default: 1 } } },
		item: { content: 'paragraph block*', defining: true },
		rule: { group: 'block' },
		text: { group: 'inline' },
		chip: { group: 'inline', inline: true },
		break: { group: 'inline', inline: true, selectable: false }
	},
	marks: { strong: {}, link: { attrs: { href: {} } } }
};

const make = (parts: unknown): Lib => {
	const lib = parts as Lib;
	return { ...lib, schema: new lib.model.Schema(spec) };
};
const ours = make({ model: ownModel, state: ownState, commands: ownCommands, lists: ownLists });
const theirs = make({
	model: referenceModel,
	state: referenceState,
	commands: referenceCommands,
	lists: referenceLists
});

const t = (value: string) => ({ type: 'text', text: value });
const b = (type: string, ...content: unknown[]) => ({ type, content });
const p = (value?: string) => (value ? b('paragraph', t(value)) : { type: 'paragraph' });
const item = (...content: unknown[]) => b('item', ...content);

const DOCS: Record<string, unknown> = {
	paragraphs: b('doc', p('ab'), p(), b('heading', t('cd')), b('code', t('e\nf\n\n')), p('g')),
	quotes: b(
		'doc',
		b('quote', p('ab'), p()),
		b('quote', p('cd')),
		p('ef'),
		b('quote', b('quote', p()))
	),
	leaves: b(
		'doc',
		{ type: 'rule' },
		b('paragraph', { type: 'chip' }, t('a'), { type: 'break' }),
		{ type: 'rule' },
		{ type: 'rule' },
		p(),
		b('box', p('b'), { type: 'rule' }),
		p('c')
	),
	lists: b(
		'doc',
		p('a'),
		b('list', item(p('b')), item(p('c'), b('list', item(p('d')), item(p()))), item(p(), p('e'))),
		b('list', item(p('f'))),
		p('g')
	),
	sections: b(
		'doc',
		b('section', b('heading', t('ab')), p('cd')),
		b('section', { type: 'heading' }, b('list', item(p('e')))),
		p('f'),
		b('box', b('section', b('heading', t('g'))))
	)
};

const COMMANDS: Record<string, (lib: Lib) => Command> = {
	...Object.fromEntries(
		(
			[
				'deleteSelection',
				'joinBackward',
				'selectNodeBackward',
				'joinForward',
				'selectNodeForward',
				'lift',
				'newlineInCode',
				'exitCode',
				'createParagraphNear',
				'liftEmptyBlock',
				'splitBlock',
				'selectAll',
				'selectTextblockStart',
				'selectTextblockEnd'
			] as const
		).map((name) => [name, (lib: Lib) => lib.commands[name]])
	),
	'wrapIn quote': ({ commands, schema }) => commands.wrapIn(schema.nodes.quote),
	'wrapIn box': ({ commands, schema }) => commands.wrapIn(schema.nodes.box),
	'heading 2': ({ commands, schema }) => commands.setBlockType(schema.nodes.heading, { level: 2 }),
	code: ({ commands, schema }) => commands.setBlockType(schema.nodes.code),
	paragraph: ({ commands, schema }) => commands.setBlockType(schema.nodes.paragraph),
	strong: ({ commands, schema }) => commands.toggleMark(schema.marks.strong),
	link: ({ commands, schema }) => commands.toggleMark(schema.marks.link, { href: '/' }),
	list: ({ lists, schema }) => lists.wrapInList(schema.nodes.list, { start: 3 }),
	'split item': ({ lists, schema }) => lists.splitListItem(schema.nodes.item),
	'lift item': ({ lists, schema }) => lists.liftListItem(schema.nodes.item),
	'sink item': ({ lists, schema }) => lists.sinkListItem(schema.nodes.item),
	Enter: ({ commands }) => commands.baseKeymap.Enter,
	Backspace: ({ commands }) => commands.baseKeymap.Backspace,
	Delete: ({ commands }) => commands.baseKeymap.Delete
};

/** What the command does from each selection: the document and the selection after it. */
function results(lib: Lib, json: unknown, name: string) {
	const doc = lib.model.Node.fromJSON(lib.schema, json);
	const command = COMMANDS[name](lib);
	const { size } = doc.content;
	// One line for each selection: a comparison of the lines is fast.
	const out: string[] = [];
	const run = (label: string, selection: ownState.Selection) => {
		const state = lib.state.EditorState.create({ doc, selection });
		let next: ownState.EditorState | null = null;
		const asked = command(state);
		const done = command(state, (tr) => {
			next = state.apply(tr);
			next.doc.check();
		});
		const after = next as ownState.EditorState | null;
		const changes = after && [
			after.doc.toString(),
			after.selection.toJSON(),
			after.storedMarks?.map((mark) => mark.toJSON())
		];
		out.push(`${label}: ${asked} ${done} ${JSON.stringify(changes)}`);
	};
	for (let from = 0; from <= size; from++) {
		const $from = doc.resolve(from);
		const { nodeAfter } = $from;
		if (nodeAfter && lib.state.NodeSelection.isSelectable(nodeAfter)) {
			run(`node ${from}`, lib.state.NodeSelection.create(doc, from));
		}
		if (!$from.parent.inlineContent) continue;
		for (let to = from; to <= size; to++) {
			if (!doc.resolve(to).parent.inlineContent) continue;
			run(`text ${from} ${to}`, lib.state.TextSelection.create(doc, from, to));
		}
	}
	run('all', new lib.state.AllSelection(doc));
	return out.join('\n');
}

describe('commands from each selection', () => {
	for (const [title, json] of Object.entries(DOCS)) {
		for (const name of Object.keys(COMMANDS)) {
			it(`${name}: ${title}`, () => {
				expect(results(ours, json, name)).toBe(results(theirs, json, name));
			});
		}
	}
});
