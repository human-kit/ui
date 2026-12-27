import { Fragment } from './fragment.js';
import { Slice } from './replace.js';
import { Mark } from './mark.js';
import type { Node, TextNode } from './node.js';
import type { ContentMatch } from './content.js';
import type { ResolvedPos } from './resolved-pos.js';
import type { Schema, Attrs, NodeType, MarkType } from './schema.js';
type DOMNode = globalThis.Node;

export interface ParseOptions {
	preserveWhitespace?: boolean | 'full';

	findPositions?: { node: DOMNode; offset: number; pos?: number }[];

	from?: number;

	to?: number;

	topNode?: Node;

	topMatch?: ContentMatch;

	context?: ResolvedPos;

	ruleFromNode?: (node: DOMNode) => Omit<TagParseRule, 'tag'> | null;
	topOpen?: boolean;
}

export interface GenericParseRule {
	priority?: number;

	consuming?: boolean;

	context?: string;

	mark?: string;

	ignore?: boolean;

	closeParent?: boolean;

	skip?: boolean;

	attrs?: Attrs;
}

export interface TagParseRule extends GenericParseRule {
	tag: string;

	namespace?: string;

	node?: string;

	getAttrs?: (node: HTMLElement) => Attrs | false | null;

	contentElement?: string | HTMLElement | ((node: HTMLElement) => HTMLElement);

	getContent?: (node: DOMNode, schema: Schema) => Fragment;

	preserveWhitespace?: boolean | 'full';
}

export interface StyleParseRule extends GenericParseRule {
	style: string;

	tag?: undefined;

	clearMark?: (mark: Mark) => boolean;

	getAttrs?: (node: string) => Attrs | false | null;
}

export type ParseRule = TagParseRule | StyleParseRule;

/** A selector that starts with the name of a tag, with no list and no combinator. */
const TAG_SELECTOR = /^([a-z][\w-]*)(?:[[.:#][^\s,>+~]*)?$/i;

export class DOMParser {
	tags: TagParseRule[] = [];
	styles: StyleParseRule[] = [];
	matchedStyles: readonly string[];
	normalizeLists: boolean;
	private readonly rulesOf = new Map<string, TagParseRule[]>();

	constructor(
		readonly schema: Schema,
		readonly rules: readonly ParseRule[]
	) {
		const matchedStyles: string[] = (this.matchedStyles = []);
		for (const rule of rules) {
			if (rule.tag != null) {
				this.tags.push(rule);
			} else if ((rule as StyleParseRule).style != null) {
				const [prop] = /[^=]*/.exec((rule as StyleParseRule).style)!;
				if (!matchedStyles.includes(prop)) matchedStyles.push(prop);
				this.styles.push(rule as StyleParseRule);
			}
		}

		// Only normalize list elements when lists in the schema can't directly contain themselves
		this.normalizeLists = !this.tags.some((r) => {
			if (!/^(ul|ol)\b/.test(r.tag!) || !r.node) return false;
			const node = schema.nodes[r.node];
			return node.contentMatch.matchType(node);
		});
	}

	parse(dom: DOMNode, options: ParseOptions = {}): Node {
		const context = new ParseContext(this, options, false);
		context.addAll(dom, Mark.none, options.from, options.to);
		return context.finish() as Node;
	}

	parseSlice(dom: DOMNode, options: ParseOptions = {}) {
		const context = new ParseContext(this, options, true);
		context.addAll(dom, Mark.none, options.from, options.to);
		return Slice.maxOpen(context.finish() as Fragment);
	}

	matchTag(dom: DOMNode, context: ParseContext, after?: TagParseRule) {
		const name = (dom as HTMLElement).localName;
		let rules = this.rulesOf.get(name);
		if (!rules) {
			// Most rules are for another tag, and a selector is slow to match.
			rules = this.tags.filter(({ tag }) => {
				const found = TAG_SELECTOR.exec(tag);
				return !found || found[1].toLowerCase() == name.toLowerCase();
			});
			this.rulesOf.set(name, rules);
		}
		for (let i = after ? rules.indexOf(after) + 1 : 0; i < rules.length; i++) {
			const rule = rules[i];
			if (
				(rule.tag == name || (dom as HTMLElement).matches(rule.tag)) &&
				(rule.namespace === undefined || (dom as HTMLElement).namespaceURI == rule.namespace) &&
				(!rule.context || context.matchesContext(rule.context))
			) {
				if (rule.getAttrs) {
					const result = rule.getAttrs(dom as HTMLElement);
					if (result === false) continue;
					rule.attrs = result || undefined;
				}
				return rule;
			}
		}
	}

	matchStyle(prop: string, value: string, context: ParseContext, after?: StyleParseRule) {
		for (let i = after ? this.styles.indexOf(after) + 1 : 0; i < this.styles.length; i++) {
			const rule = this.styles[i];
			const style = rule.style!;
			if (
				!style.startsWith(prop) ||
				(rule.context && !context.matchesContext(rule.context)) ||
				// Test that the style string either precisely matches the prop,
				// or has an '=' sign after the prop, followed by the given
				// value.
				(style.length > prop.length &&
					(style.charCodeAt(prop.length) != 61 || style.slice(prop.length + 1) != value))
			)
				continue;
			if (rule.getAttrs) {
				const result = rule.getAttrs(value);
				if (result === false) continue;
				rule.attrs = result || undefined;
			}
			return rule;
		}
	}

	static schemaRules(schema: Schema) {
		const result: ParseRule[] = [];
		const priority = (rule: ParseRule) => rule.priority ?? 50;
		const add = (types: Schema['marks'] | Schema['nodes'], key: 'mark' | 'node') => {
			for (const name in types) {
				for (const parsed of types[name].spec.parseDOM ?? []) {
					const rule: any = { ...parsed };
					const next = result.findIndex((other) => priority(other) < priority(rule));
					result.splice(next < 0 ? result.length : next, 0, rule);
					if (!(rule.mark || rule.ignore || (key == 'mark' ? rule.clearMark : rule.node)))
						rule[key] = name;
				}
			}
		};
		add(schema.marks, 'mark');
		add(schema.nodes, 'node');
		return result;
	}

	static fromSchema(schema: Schema) {
		return (
			(schema.cached.domParser as DOMParser) ||
			(schema.cached.domParser = new DOMParser(schema, DOMParser.schemaRules(schema)))
		);
	}
}

const tagSet = (tags: string) => new Set(tags.split(' '));
const blockTags = tagSet(
	'address article aside blockquote body canvas dd div dl fieldset figcaption figure footer form ' +
		'h1 h2 h3 h4 h5 h6 header hgroup hr li noscript ol output p pre section table tfoot ul'
);
const ignoreTags = tagSet('head noscript object script style title');

const listTags = tagSet('ol ul');

/** Whether no node comes after this one in its block. */
function endsBlock(dom: DOMNode) {
	for (let at: DOMNode | null = dom; at; at = at.parentNode) {
		if (blockTags.has(at.nodeName.toLowerCase())) return true;
		if (at.nextSibling) return false;
	}
	return true;
}

// Using a bitfield for node context options
const OPT_PRESERVE_WS = 1;
const OPT_PRESERVE_WS_FULL = 2;
const OPT_OPEN_LEFT = 4;

function wsOptionsFor(
	type: NodeType | null,
	preserveWhitespace: boolean | 'full' | undefined,
	base: number
) {
	if (preserveWhitespace != null)
		return (
			(preserveWhitespace ? OPT_PRESERVE_WS : 0) |
			(preserveWhitespace === 'full' ? OPT_PRESERVE_WS_FULL : 0)
		);
	return type && type.whitespace == 'pre'
		? OPT_PRESERVE_WS | OPT_PRESERVE_WS_FULL
		: base & ~OPT_OPEN_LEFT;
}

class NodeContext {
	match: ContentMatch | null;
	content: Node[] = [];

	// Marks applied to the node's children
	activeMarks: readonly Mark[] = Mark.none;

	constructor(
		readonly type: NodeType | null,
		readonly attrs: Attrs | null,
		readonly marks: readonly Mark[],
		readonly solid: boolean,
		match: ContentMatch | null,
		public options: number
	) {
		this.match = match || (options & OPT_OPEN_LEFT ? null : type!.contentMatch);
	}

	findWrapping(node: Node) {
		if (!this.match) {
			if (!this.type) return [];
			const start = this.type.contentMatch;
			const fill = start.fillBefore(Fragment.from(node));
			if (!fill) {
				const wrap = start.findWrapping(node.type);
				if (wrap) this.match = start;
				return wrap;
			}
			this.match = start.matchFragment(fill)!;
		}
		return this.match.findWrapping(node.type);
	}

	finish(openEnd: boolean): Node | Fragment {
		if (!(this.options & OPT_PRESERVE_WS)) {
			// Strip trailing whitespace
			const last = this.content[this.content.length - 1];
			if (last && last.isText && /[ \t\r\n\f]$/.test(last.text!)) {
				const text = last.text!.replace(/[ \t\r\n\f]+$/, '');
				this.content.pop();
				if (text) this.content.push((last as TextNode).withText(text));
			}
		}
		let content = Fragment.from(this.content);
		if (!openEnd && this.match)
			content = content.append(this.match.fillBefore(Fragment.empty, true)!);
		return this.type ? this.type.create(this.attrs, content, this.marks) : content;
	}

	inlineContext(node: DOMNode) {
		if (this.type) return this.type.inlineContent;
		if (this.content.length) return this.content[0].isInline;
		return node.parentNode && !blockTags.has(node.parentNode.nodeName.toLowerCase());
	}
}

class ParseContext {
	open: number = 0;
	find: { node: DOMNode; offset: number; pos?: number }[];
	needsBlock = false;
	nodes: NodeContext[];
	localPreserveWS = false;

	constructor(
		// The parser we are using.
		readonly parser: DOMParser,
		// The options passed to this parse.
		readonly options: ParseOptions,
		readonly isOpen: boolean
	) {
		const { topNode } = options;
		this.nodes = [
			new NodeContext(
				topNode ? topNode.type : isOpen ? null : parser.schema.topNodeType,
				topNode ? topNode.attrs : null,
				Mark.none,
				true,
				(topNode && options.topMatch) || null,
				wsOptionsFor(null, options.preserveWhitespace, 0) | (isOpen ? OPT_OPEN_LEFT : 0)
			)
		];
		this.find = options.findPositions ?? [];
	}

	get top() {
		return this.nodes[this.open];
	}

	// Add a DOM node to the content. Text is inserted as text node,
	// otherwise, the node is passed to `addElement` or, if it has a
	// `style` attribute, `addElementWithStyles`.
	addDOM(dom: DOMNode, marks: readonly Mark[]) {
		if (dom.nodeType == 3) this.addTextNode(dom as Text, marks);
		else if (dom.nodeType == 1) this.addElement(dom as HTMLElement, marks);
	}

	addTextNode(dom: Text, marks: readonly Mark[]) {
		let value = dom.nodeValue!;
		let dropped = 0;
		const top = this.top;
		const preserveWS =
			top.options & OPT_PRESERVE_WS_FULL
				? 'full'
				: this.localPreserveWS || (top.options & OPT_PRESERVE_WS) > 0;
		const { schema } = this.parser;
		if (preserveWS === 'full' || top.inlineContext(dom) || /[^ \t\r\n\f]/.test(value)) {
			if (!preserveWS) {
				value = value.replace(/[ \t\r\n\f]+/g, ' ');
				// If this starts with whitespace, and there is no node before it, or
				// a hard break, or a text node that ends with whitespace, strip the
				// leading space.
				if (/^[ \t\r\n\f]/.test(value) && this.open == this.nodes.length - 1) {
					const nodeBefore = top.content[top.content.length - 1];
					const domNodeBefore = dom.previousSibling;
					if (
						!nodeBefore ||
						(domNodeBefore && domNodeBefore.nodeName == 'BR') ||
						(nodeBefore.isText && /[ \t\r\n\f]$/.test(nodeBefore.text!))
					)
						value = value.slice(1);
				}
			} else if (preserveWS === 'full') {
				value = value.replace(/\r\n?/g, '\n');
			} else if (
				schema.linebreakReplacement &&
				/[\r\n]/.test(value) &&
				this.top.findWrapping(schema.linebreakReplacement.create())
			) {
				const lines = value.split(/\r?\n|\r/);
				// A newline at the end of a block shows no line. Chrome on Android writes one after a
				// new line, as it writes a `br` in other places.
				if (lines.length > 1 && !lines[lines.length - 1] && endsBlock(dom)) {
					lines.pop();
					dropped = 1;
				}
				for (let i = 0; i < lines.length; i++) {
					if (i) this.insertNode(schema.linebreakReplacement.create(), marks, true);
					if (lines[i]) this.insertNode(schema.text(lines[i]), marks, !/\S/.test(lines[i]));
				}
				value = '';
			} else {
				value = value.replace(/\r?\n|\r/g, ' ');
			}
			if (value) this.insertNode(schema.text(value), marks, !/\S/.test(value));
			this.findInText(dom, dropped);
		} else {
			this.findInside(dom);
		}
	}

	// Try to find a handler for the given tag and use that to parse. If
	// none is found, the element's content nodes are added directly.
	addElement(dom: HTMLElement, marks: readonly Mark[], matchAfter?: TagParseRule) {
		const outerWS = this.localPreserveWS;
		let top = this.top;
		const name = dom.nodeName.toLowerCase();
		// The browser makes an object for `style`, thus read it only when there is a style.
		if (name == 'pre' || (dom.hasAttribute('style') && /pre/.test(dom.style?.whiteSpace)))
			this.localPreserveWS = true;
		let ruleID: TagParseRule | undefined;
		if (listTags.has(name) && this.parser.normalizeLists) normalizeList(dom);
		const rule =
			(this.options.ruleFromNode && this.options.ruleFromNode(dom)) ||
			(ruleID = this.parser.matchTag(dom, this, matchAfter));
		out: if (rule ? rule.ignore : ignoreTags.has(name)) {
			this.findInside(dom);
			this.ignoreFallback(dom, marks);
		} else if (!rule || rule.skip || rule.closeParent) {
			if (rule && rule.closeParent) this.open = Math.max(0, this.open - 1);
			else if (rule && (rule.skip as any).nodeType) dom = rule.skip as any as HTMLElement;
			let sync;
			const oldNeedsBlock = this.needsBlock;
			if (blockTags.has(name)) {
				if (top.content.length && top.content[0].isInline && this.open) {
					this.open--;
					top = this.top;
				}
				sync = true;
				if (!top.type) this.needsBlock = true;
			} else if (!dom.firstChild) {
				this.leafFallback(dom, marks);
				break out;
			}
			const innerMarks = rule && rule.skip ? marks : this.readStyles(dom, marks);
			if (innerMarks) this.addAll(dom, innerMarks);
			if (sync) this.sync(top);
			this.needsBlock = oldNeedsBlock;
		} else {
			const innerMarks = this.readStyles(dom, marks);
			if (innerMarks)
				this.addElementByRule(
					dom,
					rule as TagParseRule,
					innerMarks,
					rule!.consuming === false ? ruleID : undefined
				);
		}
		this.localPreserveWS = outerWS;
	}

	// Called for leaf DOM nodes that would otherwise be ignored
	leafFallback(dom: DOMNode, marks: readonly Mark[]) {
		if (dom.nodeName == 'BR' && this.top.type && this.top.type.inlineContent)
			this.addTextNode(dom.ownerDocument!.createTextNode('\n'), marks);
	}

	// Called for ignored nodes
	ignoreFallback(dom: DOMNode, marks: readonly Mark[]) {
		// Ignored BR nodes should at least create an inline context
		if (dom.nodeName == 'BR' && (!this.top.type || !this.top.type.inlineContent))
			this.findPlace(this.parser.schema.text('-'), marks, true);
	}

	// Run any style parser associated with the node's styles. Either
	// return an updated array of marks, or null to indicate some of the
	// styles had a rule with `ignore` set.
	readStyles(dom: HTMLElement, marks: readonly Mark[]) {
		const styles = dom.hasAttribute('style') && dom.style;
		// Because many properties will only show up in 'normalized' form
		// in `style.item` (i.e. text-decoration becomes
		// text-decoration-line, text-decoration-color, etc), we directly
		// query the styles mentioned in our rules instead of iterating
		// over the items.
		if (styles && styles.length)
			for (const name of this.parser.matchedStyles) {
				const value = styles.getPropertyValue(name);
				if (value)
					for (let after: StyleParseRule | undefined = undefined; ;) {
						const rule = this.parser.matchStyle(name, value, this, after);
						if (!rule) break;
						if (rule.ignore) return null;
						if (rule.clearMark) marks = marks.filter((m) => !rule!.clearMark!(m));
						else marks = marks.concat(this.parser.schema.marks[rule.mark!].create(rule.attrs));
						if (rule.consuming === false) after = rule;
						else break;
					}
			}
		return marks;
	}

	// Look up a handler for the given node. If none are found, return
	// false. Otherwise, apply it, use its return value to drive the way
	// the node's content is wrapped, and return true.
	addElementByRule(
		dom: HTMLElement,
		rule: TagParseRule,
		marks: readonly Mark[],
		continueAfter?: TagParseRule
	) {
		let sync;
		let nodeType;
		if (rule.node) {
			nodeType = this.parser.schema.nodes[rule.node];
			if (!nodeType.isLeaf) {
				const inner = this.enter(nodeType, rule.attrs || null, marks, rule.preserveWhitespace);
				if (inner) {
					sync = true;
					marks = inner;
				}
			} else if (!this.insertNode(nodeType.create(rule.attrs), marks, dom.nodeName == 'BR')) {
				this.leafFallback(dom, marks);
			}
		} else {
			const markType = this.parser.schema.marks[rule.mark!];
			marks = marks.concat(markType.create(rule.attrs));
		}
		const startIn = this.top;

		if (nodeType && nodeType.isLeaf) {
			this.findInside(dom);
		} else if (continueAfter) {
			this.addElement(dom, marks, continueAfter);
		} else if (rule.getContent) {
			this.findInside(dom);
			rule
				.getContent(dom, this.parser.schema)
				.forEach((node) => this.insertNode(node, marks, false));
		} else {
			let contentDOM = dom;
			if (typeof rule.contentElement == 'string')
				contentDOM = dom.querySelector(rule.contentElement)!;
			else if (typeof rule.contentElement == 'function') contentDOM = rule.contentElement(dom);
			else if (rule.contentElement) contentDOM = rule.contentElement;
			this.findAround(dom, contentDOM, 2);
			this.addAll(contentDOM, marks);
			this.findAround(dom, contentDOM, 4);
		}
		if (sync && this.sync(startIn)) this.open--;
	}

	// Add all child nodes between `startIndex` and `endIndex` (or the
	// whole node, if not given). If `sync` is passed, use it to
	// synchronize after every block element.
	addAll(parent: DOMNode, marks: readonly Mark[], startIndex?: number, endIndex?: number) {
		let index = startIndex || 0;
		for (
			let dom = startIndex ? parent.childNodes[startIndex] : parent.firstChild,
				end = endIndex == null ? null : parent.childNodes[endIndex];
			dom != end;
			dom = dom!.nextSibling, ++index
		) {
			this.findAtPoint(parent, index);
			this.addDOM(dom!, marks);
		}
		this.findAtPoint(parent, index);
	}

	// Try to find a way to fit the given node type into the current
	// context. May add intermediate wrappers and/or leave non-solid
	// nodes that we're in.
	findPlace(node: Node, marks: readonly Mark[], cautious: boolean) {
		let route;
		let sync: NodeContext | undefined;
		for (let depth = this.open, penalty = 0; depth >= 0; depth--) {
			const cx = this.nodes[depth];
			const found = cx.findWrapping(node);
			if (found && (!route || route.length > found.length + penalty)) {
				route = found;
				sync = cx;
				if (!found.length) break;
			}
			if (cx.solid) {
				if (cautious) break;
				penalty += 2;
			}
		}
		if (!route) return null;
		this.sync(sync!);
		for (let i = 0; i < route.length; i++) marks = this.enterInner(route[i], null, marks, false);
		return marks;
	}

	// Try to insert the given node, adjusting the context when needed.
	insertNode(node: Node, marks: readonly Mark[], cautious: boolean) {
		if (node.isInline && this.needsBlock && !this.top.type) {
			const block = this.textblockFromContext();
			if (block) marks = this.enterInner(block, null, marks);
		}
		const innerMarks = this.findPlace(node, marks, cautious);
		if (innerMarks) {
			this.closeExtra();
			const top = this.top;
			if (top.match) top.match = top.match.matchType(node.type);
			let nodeMarks = Mark.none;
			for (const m of innerMarks.concat(node.marks))
				if (top.type ? top.type.allowsMarkType(m.type) : markMayApply(m.type, node.type))
					nodeMarks = m.addToSet(nodeMarks);
			top.content.push(node.mark(nodeMarks));
			return true;
		}
		return false;
	}

	// Try to start a node of the given type, adjusting the context when
	// necessary.
	enter(
		type: NodeType,
		attrs: Attrs | null,
		marks: readonly Mark[],
		preserveWS?: boolean | 'full'
	) {
		let innerMarks = this.findPlace(type.create(attrs), marks, false);
		if (innerMarks) innerMarks = this.enterInner(type, attrs, marks, true, preserveWS);
		return innerMarks;
	}

	// Open a node of the given type
	enterInner(
		type: NodeType,
		attrs: Attrs | null,
		marks: readonly Mark[],
		solid: boolean = false,
		preserveWS?: boolean | 'full'
	) {
		this.closeExtra();
		const top = this.top;
		top.match = top.match && top.match.matchType(type);
		let options = wsOptionsFor(type, preserveWS, top.options);
		if (top.options & OPT_OPEN_LEFT && top.content.length == 0) options |= OPT_OPEN_LEFT;
		let applyMarks = Mark.none;
		marks = marks.filter((m) => {
			if (top.type ? top.type.allowsMarkType(m.type) : markMayApply(m.type, type)) {
				applyMarks = m.addToSet(applyMarks);
				return false;
			}
			return true;
		});
		this.nodes.push(new NodeContext(type, attrs, applyMarks, solid, null, options));
		this.open++;
		return marks;
	}

	// Make sure all nodes above this.open are finished and added to
	// their parents
	closeExtra(openEnd = false) {
		let i = this.nodes.length - 1;
		if (i > this.open) {
			for (; i > this.open; i--)
				this.nodes[i - 1].content.push(this.nodes[i].finish(openEnd) as Node);
			this.nodes.length = this.open + 1;
		}
	}

	finish() {
		this.open = 0;
		this.closeExtra(this.isOpen);
		return this.nodes[0].finish(!!(this.isOpen || this.options.topOpen));
	}

	sync(to: NodeContext) {
		for (let i = this.open; i >= 0; i--) {
			if (this.nodes[i] == to) {
				this.open = i;
				return true;
			} else if (this.localPreserveWS) {
				this.nodes[i].options |= OPT_PRESERVE_WS;
			}
		}
		return false;
	}

	get currentPos() {
		this.closeExtra();
		let pos = 0;
		for (let i = this.open; i >= 0; i--) {
			const content = this.nodes[i].content;
			for (let j = content.length - 1; j >= 0; j--) pos += content[j].nodeSize;
			if (i) pos++;
		}
		return pos;
	}

	findAtPoint(parent: DOMNode, offset: number) {
		for (const find of this.find)
			if (find.node == parent && find.offset == offset) find.pos = this.currentPos;
	}

	/** With a content element, it finds only the positions before or after that element. */
	findInside(parent: DOMNode, content?: DOMNode, side = 0) {
		for (const find of this.find)
			if (
				find.pos == null &&
				parent.nodeType == 1 &&
				parent.contains(find.node) &&
				(!content || content.compareDocumentPosition(find.node) & side)
			)
				find.pos = this.currentPos;
	}

	findAround(parent: DOMNode, content: DOMNode, side: number) {
		if (parent != content) this.findInside(parent, content, side);
	}

	/** `dropped` characters at the end of the text are not in the content. */
	findInText(textNode: Text, dropped = 0) {
		for (const find of this.find)
			if (find.node == textNode) {
				const after = textNode.nodeValue!.length - find.offset;
				find.pos = this.currentPos - Math.max(0, after - dropped);
			}
	}

	// Determines whether the given context string matches this context.
	matchesContext(context: string) {
		if (context.indexOf('|') > -1) return context.split(/\s*\|\s*/).some(this.matchesContext, this);

		const parts = context.split('/');
		const option = this.options.context;
		const useRoot = !this.isOpen && (!option || option.parent.type == this.nodes[0].type);
		const minDepth = -(option ? option.depth + 1 : 0) + (useRoot ? 0 : 1);
		const match = (i: number, depth: number) => {
			for (; i >= 0; i--) {
				const part = parts[i];
				if (part == '') {
					if (i == parts.length - 1 || i == 0) continue;
					for (; depth >= minDepth; depth--) if (match(i - 1, depth)) return true;
					return false;
				} else {
					const next =
						depth > 0 || (depth == 0 && useRoot)
							? this.nodes[depth].type
							: option && depth >= minDepth
								? option.node(depth - minDepth).type
								: null;
					if (!next || (next.name != part && !next.isInGroup(part))) return false;
					depth--;
				}
			}
			return true;
		};
		return match(parts.length - 1, this.open);
	}

	textblockFromContext() {
		const $context = this.options.context;
		if ($context)
			for (let d = $context.depth; d >= 0; d--) {
				const deflt = $context.node(d).contentMatchAt($context.indexAfter(d)).defaultType;
				if (deflt && deflt.isTextblock && deflt.defaultAttrs) return deflt;
			}
		for (const name in this.parser.schema.nodes) {
			const type = this.parser.schema.nodes[name];
			if (type.isTextblock && type.defaultAttrs) return type;
		}
	}
}

// Kludge to work around directly nested list nodes produced by some
// tools and allowed by browsers to mean that the nested list is
// actually part of the list item above it.
function normalizeList(dom: DOMNode) {
	for (
		let child = dom.firstChild, prevItem: ChildNode | null = null;
		child;
		child = child.nextSibling
	) {
		const name = child.nodeType == 1 ? child.nodeName.toLowerCase() : null;
		if (name && listTags.has(name) && prevItem) {
			prevItem.appendChild(child);
			child = prevItem;
		} else if (name == 'li') {
			prevItem = child;
		} else if (name) {
			prevItem = null;
		}
	}
}

// Used when finding a mark at the top level of a fragment parse.
// Checks whether it would be reasonable to apply a given mark type to
// a given node, by looking at the way the mark occurs in the schema.
function markMayApply(markType: MarkType, nodeType: NodeType) {
	const nodes = nodeType.schema.nodes;
	for (const name in nodes) {
		const parent = nodes[name];
		if (!parent.allowsMarkType(markType)) continue;
		const seen: ContentMatch[] = [];
		const scan = (match: ContentMatch) => {
			seen.push(match);
			for (let i = 0; i < match.edgeCount; i++) {
				const { type, next } = match.edge(i);
				if (type == nodeType) return true;
				if (seen.indexOf(next) < 0 && scan(next)) return true;
			}
		};
		if (scan(parent.contentMatch)) return true;
	}
}
