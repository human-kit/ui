import { Schema, type MarkSpec, type NodeSpec } from '../../internal/editor/model/index.js';
import { sanitizeImageUrl, sanitizeLinkUrl, sanitizePastedImageUrl } from './url.js';

/** The nodes of the default schema. */
export type ComposerNodeName =
	| 'doc'
	| 'paragraph'
	| 'text'
	| 'blockquote'
	| 'codeBlock'
	| 'bulletList'
	| 'orderedList'
	| 'listItem'
	| 'image'
	| 'hardBreak';

/** The marks of the default schema. */
export type ComposerMarkName = 'link' | 'bold' | 'italic' | 'strike' | 'code';

/** The node types a schema must keep: without them there is no document. */
const REQUIRED_NODES = new Set(['doc', 'paragraph', 'text']);

function styleValue(element: HTMLElement | string, name: string): string {
	return typeof element === 'string' ? element : element.style.getPropertyValue(name);
}

/** The node specs of the default schema, in the order of the schema. */
export const composerNodes: Record<ComposerNodeName, NodeSpec> = {
	doc: { content: 'block+' },
	paragraph: {
		content: 'inline*',
		group: 'block',
		parseDOM: [{ tag: 'p' }],
		toDOM: () => ['p', 0]
	},
	blockquote: {
		content: 'block+',
		group: 'block',
		defining: true,
		parseDOM: [{ tag: 'blockquote' }],
		toDOM: () => ['blockquote', 0]
	},
	codeBlock: {
		content: 'text*',
		marks: '',
		group: 'block',
		code: true,
		defining: true,
		attrs: { language: { default: null } },
		parseDOM: [
			{
				tag: 'pre',
				preserveWhitespace: 'full',
				getAttrs: (element) => {
					const code = (element as HTMLElement).querySelector('code');
					const match = /(?:^|\s)language-([\w+-]+)/.exec(code?.className ?? '');
					return { language: match ? match[1] : null };
				}
			}
		],
		toDOM: (node) => [
			'pre',
			['code', node.attrs.language ? { class: `language-${node.attrs.language}` } : {}, 0]
		]
	},
	bulletList: {
		content: 'listItem+',
		group: 'block',
		parseDOM: [{ tag: 'ul' }],
		toDOM: () => ['ul', 0]
	},
	orderedList: {
		content: 'listItem+',
		group: 'block',
		attrs: { order: { default: 1 } },
		parseDOM: [
			{
				tag: 'ol',
				getAttrs: (element) => {
					const start = (element as HTMLElement).getAttribute('start');
					return { order: start && /^\d+$/.test(start) ? Number(start) : 1 };
				}
			}
		],
		toDOM: (node) => (node.attrs.order === 1 ? ['ol', 0] : ['ol', { start: node.attrs.order }, 0])
	},
	listItem: {
		content: 'paragraph block*',
		defining: true,
		parseDOM: [{ tag: 'li' }],
		toDOM: () => ['li', 0]
	},
	text: { group: 'inline' },
	image: {
		inline: true,
		group: 'inline',
		draggable: true,
		attrs: { src: {}, alt: { default: null }, title: { default: null } },
		parseDOM: [
			{
				tag: 'img[src]',
				getAttrs: (element) => {
					const src = sanitizePastedImageUrl((element as HTMLElement).getAttribute('src'));
					if (!src) return false;
					return {
						src,
						alt: (element as HTMLElement).getAttribute('alt') || null,
						title: (element as HTMLElement).getAttribute('title') || null
					};
				}
			}
		],
		toDOM: (node) => {
			const src = sanitizeImageUrl(node.attrs.src);
			return ['img', { src: src ?? undefined, alt: node.attrs.alt, title: node.attrs.title }];
		}
	},
	hardBreak: {
		inline: true,
		group: 'inline',
		selectable: false,
		// A change to or from a code block swaps it with a line feed.
		linebreakReplacement: true,
		leafText: () => '\n',
		parseDOM: [{ tag: 'br' }],
		toDOM: () => ['br']
	}
};

/** The mark specs of the default schema. The order is the order of nesting: link is outermost. */
export const composerMarks: Record<ComposerMarkName, MarkSpec> = {
	link: {
		attrs: { href: {}, title: { default: null } },
		inclusive: false,
		parseDOM: [
			{
				tag: 'a[href]',
				getAttrs: (element) => {
					const href = sanitizeLinkUrl((element as HTMLElement).getAttribute('href'));
					if (!href) return false;
					return { href, title: (element as HTMLElement).getAttribute('title') || null };
				}
			}
		],
		toDOM: (mark) => [
			'a',
			{
				href: sanitizeLinkUrl(mark.attrs.href) ?? undefined,
				title: mark.attrs.title,
				rel: 'noopener noreferrer nofollow'
			},
			0
		]
	},
	bold: {
		parseDOM: [
			{ tag: 'strong' },
			// A word processor wraps a whole paste in `<b style="font-weight: normal">`; that is
			// not bold.
			{
				tag: 'b',
				getAttrs: (element) => styleValue(element, 'font-weight') !== 'normal' && null
			},
			{ style: 'font-weight=400', clearMark: (mark) => mark.type.name === 'bold' },
			{ style: 'font-weight=normal', clearMark: (mark) => mark.type.name === 'bold' },
			{
				style: 'font-weight',
				getAttrs: (value) => /^(bold(er)?|[6-9]\d{2,})$/.test(value as string) && null
			}
		],
		toDOM: () => ['strong', 0]
	},
	italic: {
		parseDOM: [
			{ tag: 'i' },
			{ tag: 'em' },
			{ style: 'font-style=normal', clearMark: (mark) => mark.type.name === 'italic' },
			{ style: 'font-style=italic' }
		],
		toDOM: () => ['em', 0]
	},
	strike: {
		parseDOM: [
			{ tag: 's' },
			{ tag: 'del' },
			{ tag: 'strike' },
			{
				style: 'text-decoration',
				getAttrs: (value) => (value as string).includes('line-through') && null
			},
			{
				style: 'text-decoration-line',
				getAttrs: (value) => (value as string).includes('line-through') && null
			}
		],
		toDOM: () => ['s', 0]
	},
	code: {
		code: true,
		// Code is literal text: no other mark lives inside it.
		excludes: '_',
		parseDOM: [{ tag: 'code' }],
		toDOM: () => ['code', 0]
	}
};

/** Reads the `data` of a chip from its attribute. Invalid JSON gives `null`. */
function readMentionData(element: HTMLElement): unknown {
	const raw = element.getAttribute('data-mention-data');
	if (raw === null) return null;
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}

/**
 * An atomic inline node for a mention chip. The default schema does not include it. Add it
 * with `createComposerSchema({ nodes: { mention: mentionNodeSpec } })`, and put
 * `Composer.Mention` in the root to insert chips.
 *
 * Its attributes are `trigger`, `id`, `label` and `data` (any JSON, or `null`). Its text, for the
 * character count and for plain text, is the trigger and the label (`@Ada`). In HTML it is a
 * `<span data-mention-token>` with `data-trigger`, `data-id`, `data-label` and, when there is
 * data, `data-mention-data`. An id that comes back from HTML is a string.
 */
export const mentionNodeSpec: NodeSpec = {
	inline: true,
	group: 'inline',
	atom: true,
	// Not selectable: the arrow keys move the caret over a chip in one step.
	selectable: false,
	attrs: { trigger: { default: '@' }, id: {}, label: {}, data: { default: null } },
	leafText: (node) => `${node.attrs.trigger}${node.attrs.label}`,
	parseDOM: [
		{
			tag: 'span[data-mention-token]',
			getAttrs: (element) => {
				const el = element as HTMLElement;
				const id = el.getAttribute('data-id');
				if (!id) return false;
				const trigger = el.getAttribute('data-trigger') ?? '@';
				const text = el.textContent ?? '';
				return {
					trigger,
					id,
					label:
						el.getAttribute('data-label') ??
						(text.startsWith(trigger) ? text.slice(trigger.length) : text),
					data: readMentionData(el)
				};
			}
		}
	],
	toDOM: (node) => [
		'span',
		{
			'data-mention-token': '',
			'data-trigger': node.attrs.trigger,
			'data-id': String(node.attrs.id),
			'data-label': node.attrs.label,
			'data-mention-data':
				node.attrs.data === null || node.attrs.data === undefined
					? undefined
					: JSON.stringify(node.attrs.data)
		},
		`${node.attrs.trigger}${node.attrs.label}`
	]
};

export type ComposerSchemaOptions = {
	/**
	 * Node and mark names to leave out of the default schema, for example `['image']` or
	 * `['codeBlock', 'blockquote']`. The `doc`, `paragraph` and `text` nodes stay.
	 */
	exclude?: string[];
	/** Nodes to add, or to put in place of a default node with the same name. */
	nodes?: Record<string, NodeSpec>;
	/** Marks to add, or to put in place of a default mark with the same name. */
	marks?: Record<string, MarkSpec>;
};

/**
 * Makes a schema from the default nodes and marks. Use it to restrict the schema
 * (`exclude`) or to extend it (`nodes`, `marks`), and give the result to `Composer.Root`.
 */
export function createComposerSchema(options: ComposerSchemaOptions = {}): Schema {
	const exclude = new Set(options.exclude ?? []);
	for (const name of REQUIRED_NODES) exclude.delete(name);
	// A list item has no use without a list.
	if (exclude.has('bulletList') && exclude.has('orderedList')) exclude.add('listItem');

	const nodes: Record<string, NodeSpec> = {};
	for (const [name, spec] of Object.entries(composerNodes)) {
		if (!exclude.has(name)) nodes[name] = spec;
	}
	Object.assign(nodes, options.nodes);

	const marks: Record<string, MarkSpec> = {};
	for (const [name, spec] of Object.entries(composerMarks)) {
		if (!exclude.has(name)) marks[name] = spec;
	}
	Object.assign(marks, options.marks);

	return new Schema({ nodes, marks });
}

let defaultSchema: Schema | null = null;

const adopted = new WeakMap<Schema, Schema>();

/**
 * The schema of the editor for a schema that the app made with its own `prosemirror-model`: the
 * same nodes and marks, from the same specs.
 */
export function ownSchema(schema: Schema): Schema {
	if (schema instanceof Schema) return schema;
	const own = adopted.get(schema) ?? new Schema((schema as Schema).spec);
	adopted.set(schema, own);
	return own;
}

/** The schema with every default node and mark. It is made on the first call. */
export function getDefaultComposerSchema(): Schema {
	return (defaultSchema ??= createComposerSchema());
}
