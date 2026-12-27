import type {
	DOMOutputSpec,
	Fragment,
	Mark,
	Node as ProseMirrorNode
} from '../../internal/editor/model/index.js';

/**
 * Writes a document of the editor as an HTML string, from the `toDOM` of its schema and with no
 * DOM. The server uses it to render the value before the editor mounts, and the HTML helper
 * uses it to export.
 *
 * With `editor: true` the markup is the markup the editor view makes: a `<br>` at the end of an
 * empty text block, and `contenteditable="false"` on inline leaves. The editor then mounts on
 * the same element with no change of layout.
 */
export type RenderHTMLOptions = {
	editor?: boolean;
	/** With `editor`, the placeholder that the editor puts on the paragraph of an empty document. */
	placeholder?: string;
};

const VOID_ELEMENTS = new Set([
	'area',
	'base',
	'br',
	'col',
	'embed',
	'hr',
	'img',
	'input',
	'link',
	'meta',
	'source',
	'track',
	'wbr'
]);

/**
 * The HTML of an output spec, in two parts: before and after the hole (`0`) that the content goes
 * in. The parts stay apart from the start. A mark in the text for the place of the hole would not
 * be safe: the content of a document can hold any text, the mark too.
 */
type SpecHTML = { open: string; close: string; hole: boolean };

export function escapeHTML(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
	return escapeHTML(value).replace(/"/g, '&quot;');
}

function attributesOf(attrs: Record<string, unknown>): string {
	let out = '';
	for (const [name, value] of Object.entries(attrs)) {
		if (value === null || value === undefined || value === false) continue;
		// An attribute name from a spec, never from content; still, keep it to a safe set.
		if (!/^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/.test(name)) continue;
		out += value === true ? ` ${name}` : ` ${name}="${escapeAttribute(String(value))}"`;
	}
	return out;
}

/**
 * Writes one output spec. `extra` adds attributes to the outermost element (they do not replace
 * the spec's own).
 */
function renderSpec(spec: DOMOutputSpec, extra?: Record<string, unknown>): SpecHTML {
	if (typeof spec === 'string') return { open: escapeHTML(spec), close: '', hole: false };
	if (!Array.isArray(spec)) {
		throw new Error('The HTML renderer needs a toDOM that returns an array spec.');
	}
	const [rawTag, ...rest] = spec as readonly unknown[];
	// A namespaced tag is written as `namespace tag`.
	const tag = String(rawTag).split(' ').pop() as string;
	// The DOM refuses such a name too. A spec can make its tag from an attribute of the document.
	if (!/^[a-zA-Z][-a-zA-Z0-9_:.]*$/.test(tag)) {
		throw new Error(`The HTML renderer cannot write an element with the name "${tag}".`);
	}
	let attrs: Record<string, unknown> = {};
	let start = 0;
	const second = rest[0];
	if (second && typeof second === 'object' && !Array.isArray(second)) {
		attrs = second as Record<string, unknown>;
		start = 1;
	}
	if (extra) {
		for (const [name, value] of Object.entries(extra)) {
			if (attrs[name] === undefined || attrs[name] === null) attrs = { ...attrs, [name]: value };
		}
	}
	const html: SpecHTML = { open: `<${tag}${attributesOf(attrs)}>`, close: '', hole: false };
	if (VOID_ELEMENTS.has(tag.toLowerCase())) return html;
	for (const child of rest.slice(start)) {
		if (child === 0) {
			html.hole = true;
			continue;
		}
		const inner = renderSpec(child as DOMOutputSpec);
		html[html.hole ? 'close' : 'open'] += inner.open;
		html.close += inner.close;
		html.hole ||= inner.hole;
	}
	html[html.hole ? 'close' : 'open'] += `</${tag}>`;
	return html;
}

function needsTrailingBreak(node: ProseMirrorNode): boolean {
	const last = node.lastChild;
	return !last || !last.isText || /\n$/.test(last.text ?? '');
}

/** Whether the editor gives the inline leaf `contenteditable="false"`. */
function isUneditableLeaf(node: ProseMirrorNode): boolean {
	return node.isLeaf && !node.isText && node.type.name !== 'hardBreak';
}

/**
 * Whether a text block ends with an inline leaf that is not editable. Chrome and Safari then get
 * a separator image before the trailing break, for the caret; the server writes it too, so the
 * markup does not change when the editor mounts. In Firefox the editor removes it, with no
 * change of layout.
 */
function endsWithUneditable(node: ProseMirrorNode): boolean {
	const last = node.lastChild;
	return !!last && isUneditableLeaf(last);
}

function renderNode(
	node: ProseMirrorNode,
	options: RenderHTMLOptions,
	attrs?: Record<string, unknown>
): string {
	if (node.isText) return escapeHTML(node.text ?? '');
	const toDOM = node.type.spec.toDOM;
	if (!toDOM) return renderFragment(node.content, options);
	const hacks = options.editor && node.isTextblock && needsTrailingBreak(node);
	let content = renderFragment(node.content, options, hacks && endsWithUneditable(node));
	if (hacks) content += '<br class="ProseMirror-trailingBreak">';
	let extra = attrs;
	if (options.editor && isUneditableLeaf(node)) {
		extra = { contenteditable: 'false' };
		if (node.type.spec.draggable) extra.draggable = 'true';
	}
	const { open, close, hole } = renderSpec(toDOM(node), extra);
	return hole ? open + content + close : open;
}

/**
 * Writes a fragment. Neighbours that share a mark share its element, as in the editor view.
 * `separator` adds the separator image of the editor after the last node, in its marks.
 */
export function renderFragment(
	fragment: Fragment,
	options: RenderHTMLOptions = {},
	separator = false
): string {
	let out = '';
	const active: { mark: Mark; close: string }[] = [];
	fragment.forEach((node) => {
		if (active.length || node.marks.length) {
			let keep = 0;
			let rendered = 0;
			while (keep < active.length && rendered < node.marks.length) {
				const next = node.marks[rendered];
				if (!next.eq(active[keep].mark) || next.type.spec.spanning === false) break;
				keep++;
				rendered++;
			}
			while (keep < active.length) out += (active.pop() as { close: string }).close;
			while (rendered < node.marks.length) {
				const mark = node.marks[rendered++];
				const toDOM = mark.type.spec.toDOM;
				if (!toDOM) continue;
				const { open, close } = renderSpec(toDOM(mark, node.isInline));
				out += open;
				active.push({ mark, close });
			}
		}
		out += renderNode(node, options);
	});
	if (separator) out += '<img class="ProseMirror-separator" alt="">';
	while (active.length) out += (active.pop() as { close: string }).close;
	return out;
}

/** Writes the content of a document (its children), as an HTML string. */
export function renderDocument(doc: ProseMirrorNode, options: RenderHTMLOptions = {}): string {
	const first = doc.firstChild;
	if (
		options.editor &&
		options.placeholder &&
		first &&
		doc.childCount === 1 &&
		first.type === doc.type.schema.nodes.paragraph &&
		first.content.size === 0
	) {
		return renderNode(first, options, { 'data-placeholder': options.placeholder });
	}
	return renderFragment(doc.content, options);
}
