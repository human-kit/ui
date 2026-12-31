import type { Attrs, Node, NodeType } from './model/index.js';
import { canJoin, findWrapping } from './transform/index.js';
import {
	Plugin,
	type Transaction,
	type EditorState,
	type TextSelection,
	type Command
} from './state/index.js';
import type { EditorView } from './view/index.js';

type Handler = (
	state: EditorState,
	match: RegExpMatchArray,
	start: number,
	end: number
) => Transaction | null;

/** A change that the editor makes when the text before the caret matches a pattern. */
export class InputRule {
	constructor(
		readonly match: RegExp,
		readonly handler: Handler
	) {}
}

const MAX_MATCH = 500;

type PluginState = { transform: Transaction; from: number; to: number; text: string } | null;

export function inputRules({ rules }: { rules: readonly InputRule[] }) {
	const plugin: Plugin<PluginState> = new Plugin<PluginState>({
		state: {
			init() {
				return null;
			},
			apply(this: typeof plugin, tr, prev) {
				const stored = tr.getMeta(this);
				if (stored) return stored;
				return tr.selectionSet || tr.docChanged ? null : prev;
			}
		},

		props: {
			handleTextInput(view, from, to, text) {
				return run(view, from, to, text, rules, plugin);
			},
			handleDOMEvents: {
				compositionend: (view) => {
					setTimeout(() => {
						const { $cursor } = view.state.selection as TextSelection;
						if ($cursor) run(view, $cursor.pos, $cursor.pos, '', rules, plugin);
					});
				}
			}
		},

		isInputRules: true
	});
	return plugin;
}

function run(
	view: EditorView,
	from: number,
	to: number,
	text: string,
	rules: readonly InputRule[],
	plugin: Plugin
) {
	if (view.composing) return false;
	const state = view.state;
	const $from = state.doc.resolve(from);
	const textBefore =
		$from.parent.textBetween(
			Math.max(0, $from.parentOffset - MAX_MATCH),
			$from.parentOffset,
			null,
			'\ufffc'
		) + text;
	if ($from.parent.type.spec.code) return false;
	for (let i = 0; i < rules.length; i++) {
		const rule = rules[i];
		const match = rule.match.exec(textBefore);
		if (!match || match[0].length < text.length) continue;
		const startPos = from - (match[0].length - text.length);
		const tr = rule.handler(state, match, startPos, to);
		if (!tr) continue;
		tr.setMeta(plugin, { transform: tr, from, to, text });
		view.dispatch(tr);
		return true;
	}
	return false;
}

export const undoInputRule: Command = (state, dispatch) => {
	const plugins = state.plugins;
	for (let i = 0; i < plugins.length; i++) {
		const plugin = plugins[i];
		let undoable;
		if ((plugin.spec as any).isInputRules && (undoable = plugin.getState(state))) {
			if (dispatch) {
				const tr = state.tr;
				const toUndo = undoable.transform;
				for (let j = toUndo.steps.length - 1; j >= 0; j--)
					tr.step(toUndo.steps[j].invert(toUndo.docs[j]));
				if (undoable.text) {
					const marks = tr.doc.resolve(undoable.from).marks();
					tr.replaceWith(undoable.from, undoable.to, state.schema.text(undoable.text, marks));
				} else {
					tr.delete(undoable.from, undoable.to);
				}
				dispatch(tr);
			}
			return true;
		}
	}
	return false;
};

type GetAttrs = Attrs | null | ((match: RegExpMatchArray) => Attrs | null);

const attrsOf = (attrs: GetAttrs | undefined, match: RegExpMatchArray) =>
	typeof attrs === 'function' ? (attrs as (match: RegExpMatchArray) => Attrs | null)(match) : attrs;

/** A rule that wraps the text block in a node, or adds it to the same node before it. */
export function wrappingInputRule(
	pattern: RegExp,
	nodeType: NodeType,
	getAttrs?: GetAttrs,
	joinPredicate?: (match: RegExpMatchArray, node: Node) => boolean
): InputRule {
	return new InputRule(pattern, (state, match, start, end) => {
		const attrs = attrsOf(getAttrs, match);
		const tr = state.tr.delete(start, end);
		const range = tr.doc.resolve(start).blockRange();
		const wrapping = range && findWrapping(range, nodeType, attrs);
		if (!wrapping) return null;
		tr.wrap(range!, wrapping);
		const before = tr.doc.resolve(start - 1).nodeBefore;
		if (
			before &&
			before.type === nodeType &&
			canJoin(tr.doc, start - 1) &&
			(!joinPredicate || joinPredicate(match, before))
		) {
			tr.join(start - 1);
		}
		return tr;
	});
}

/** A rule that changes the type of the text block. */
export function textblockTypeInputRule(
	pattern: RegExp,
	nodeType: NodeType,
	getAttrs?: GetAttrs
): InputRule {
	return new InputRule(pattern, (state, match, start, end) => {
		const $start = state.doc.resolve(start);
		if (!$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), nodeType)) {
			return null;
		}
		return state.tr
			.delete(start, end)
			.setBlockType(start, start, nodeType, attrsOf(getAttrs, match));
	});
}
