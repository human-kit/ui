import type { Fragment } from './fragment.js';
import type { Node } from './node.js';
import type { Schema, NodeType, MarkType } from './schema.js';
import type { Mark } from './mark.js';
type DOMNode = globalThis.Node;

export type DOMOutputSpec =
	Element | { dom: Element; contentDOM?: Element } | readonly [string, ...any[]];

export class DOMSerializer {
	constructor(
		readonly nodes: { [node: string]: (node: Node) => DOMOutputSpec },
		readonly marks: { [mark: string]: (mark: Mark, inline: boolean) => DOMOutputSpec }
	) {}

	serializeFragment(
		fragment: Fragment,
		options: { document?: Document } = {},
		target?: HTMLElement | DocumentFragment
	) {
		if (!target) target = doc(options).createDocumentFragment();

		let top = target!;
		const active: [Mark, HTMLElement | DocumentFragment][] = [];
		fragment.forEach((node) => {
			if (active.length || node.marks.length) {
				let keep = 0;
				let rendered = 0;
				while (keep < active.length && rendered < node.marks.length) {
					const next = node.marks[rendered];
					if (!this.marks[next.type.name]) {
						rendered++;
						continue;
					}
					if (!next.eq(active[keep][0]) || next.type.spec.spanning === false) break;
					keep++;
					rendered++;
				}
				while (keep < active.length) top = active.pop()![1];
				while (rendered < node.marks.length) {
					const add = node.marks[rendered++];
					const markDOM = this.serializeMark(add, node.isInline, options);
					if (markDOM) {
						active.push([add, top]);
						top.appendChild(markDOM.dom);
						top = markDOM.contentDOM || (markDOM.dom as HTMLElement);
					}
				}
			}
			top.appendChild(this.serializeNodeInner(node, options));
		});

		return target;
	}

	serializeNodeInner(node: Node, options: { document?: Document }) {
		if (node.isText) return doc(options).createTextNode(node.text!);
		const { dom, contentDOM } = renderSpec(
			doc(options),
			this.nodes[node.type.name](node),
			null,
			node.attrs
		);
		if (contentDOM) {
			if (node.isLeaf) throw new RangeError('Content hole not allowed in a leaf node spec');
			this.serializeFragment(node.content, options, contentDOM);
		}
		return dom;
	}

	serializeNode(node: Node, options: { document?: Document } = {}) {
		let dom = this.serializeNodeInner(node, options);
		for (let i = node.marks.length - 1; i >= 0; i--) {
			const wrap = this.serializeMark(node.marks[i], node.isInline, options);
			if (wrap) {
				(wrap.contentDOM || wrap.dom).appendChild(dom);
				dom = wrap.dom;
			}
		}
		return dom;
	}

	serializeMark(mark: Mark, inline: boolean, options: { document?: Document } = {}) {
		const toDOM = this.marks[mark.type.name];
		return toDOM && renderSpec(doc(options), toDOM(mark, inline), null, mark.attrs);
	}

	static renderSpec(
		doc: Document,
		structure: DOMOutputSpec,
		xmlNS?: string | null
	): {
		dom: HTMLElement;
		contentDOM?: HTMLElement;
	};
	static renderSpec(
		doc: Document,
		structure: DOMOutputSpec,
		xmlNS: string | null = null,
		blockArraysIn?: { [name: string]: any }
	): {
		dom: HTMLElement;
		contentDOM?: HTMLElement;
	} {
		// Kludge for backwards-compatibility with accidental original behavious
		if (typeof structure == 'string') return { dom: doc.createTextNode(structure) as any };

		return renderSpec(doc, structure, xmlNS, blockArraysIn);
	}

	static fromSchema(schema: Schema): DOMSerializer {
		return (
			(schema.cached.domSerializer as DOMSerializer) ||
			(schema.cached.domSerializer = new DOMSerializer(
				this.nodesFromSchema(schema),
				this.marksFromSchema(schema)
			))
		);
	}

	static nodesFromSchema(schema: Schema) {
		const result = gatherToDOM(schema.nodes);
		if (!result.text) result.text = (node) => node.text;
		return result as { [node: string]: (node: Node) => DOMOutputSpec };
	}

	static marksFromSchema(schema: Schema) {
		return gatherToDOM(schema.marks) as {
			[mark: string]: (mark: Mark, inline: boolean) => DOMOutputSpec;
		};
	}
}

function gatherToDOM(obj: { [node: string]: NodeType | MarkType }) {
	const result: { [node: string]: (value: any, inline: boolean) => DOMOutputSpec } = {};
	for (const name in obj) {
		const toDOM = obj[name].spec.toDOM;
		if (toDOM) result[name] = toDOM;
	}
	return result;
}

function doc(options: { document?: Document }) {
	return options.document || window.document;
}

const suspiciousAttributeCache = new WeakMap<any, readonly any[] | null>();

function suspiciousAttributes(attrs: { [name: string]: any }): readonly any[] | null {
	let value = suspiciousAttributeCache.get(attrs);
	if (value === undefined)
		suspiciousAttributeCache.set(attrs, (value = suspiciousAttributesInner(attrs)));
	return value;
}

function suspiciousAttributesInner(attrs: { [name: string]: any }): readonly any[] | null {
	let result: any[] | null = null;
	function scan(value: any) {
		if (value && typeof value == 'object') {
			if (Array.isArray(value)) {
				if (typeof value[0] == 'string') {
					if (!result) result = [];
					result.push(value);
				} else {
					for (let i = 0; i < value.length; i++) scan(value[i]);
				}
			} else {
				for (const prop in value) scan(value[prop]);
			}
		}
	}
	scan(attrs);
	return result;
}

function renderSpec(
	doc: Document,
	structure: DOMOutputSpec,
	xmlNS: string | null,
	blockArraysIn?: { [name: string]: any }
): {
	dom: HTMLElement;
	contentDOM?: HTMLElement;
} {
	if ((structure as DOMNode).nodeType == 1) return { dom: structure as HTMLElement };
	if ((structure as any).dom && (structure as any).dom.nodeType == 1)
		return structure as { dom: HTMLElement; contentDOM?: HTMLElement };
	let tagName = (structure as [string])[0];
	let suspicious;
	if (typeof tagName != 'string') throw new RangeError('Invalid array passed to renderSpec');
	if (
		blockArraysIn &&
		(suspicious = suspiciousAttributes(blockArraysIn)) &&
		suspicious.indexOf(structure) > -1
	)
		throw new RangeError(
			'Using an array from an attribute object as a DOM spec. This may be an attempted cross site scripting attack.'
		);
	const space = tagName.indexOf(' ');
	if (space > 0) {
		xmlNS = tagName.slice(0, space);
		tagName = tagName.slice(space + 1);
	}
	let contentDOM: HTMLElement | undefined;
	const dom = (
		xmlNS ? doc.createElementNS(xmlNS, tagName) : doc.createElement(tagName)
	) as HTMLElement;
	const attrs = (structure as any)[1];
	let start = 1;
	if (attrs && typeof attrs == 'object' && attrs.nodeType == null && !Array.isArray(attrs)) {
		start = 2;
		for (const name in attrs)
			if (attrs[name] != null) {
				const space = name.indexOf(' ');
				if (space > 0) dom.setAttributeNS(name.slice(0, space), name.slice(space + 1), attrs[name]);
				else if (name == 'style' && dom.style) dom.style.cssText = attrs[name];
				else dom.setAttribute(name, attrs[name]);
			}
	}
	for (let i = start; i < (structure as readonly any[]).length; i++) {
		const child = (structure as any)[i] as DOMOutputSpec | string | 0;
		if (child === 0) {
			if (i < (structure as readonly any[]).length - 1 || i > start)
				throw new RangeError('Content hole must be the only child of its parent node');
			return { dom, contentDOM: dom };
		} else if (typeof child == 'string') {
			dom.appendChild(doc.createTextNode(child));
		} else {
			const { dom: inner, contentDOM: innerContent } = renderSpec(doc, child, xmlNS, blockArraysIn);
			dom.appendChild(inner);
			if (innerContent) {
				if (contentDOM) throw new RangeError('Multiple content holes');
				contentDOM = innerContent as HTMLElement;
			}
		}
	}
	return { dom, contentDOM };
}
