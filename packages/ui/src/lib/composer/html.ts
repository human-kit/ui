/**
 * HTML in and out for the composer, as `@human-kit/ui/composer/html`. It uses the schema of the
 * composer, but not the editor view.
 */
import { DOMParser as ProseMirrorDOMParser, type Schema } from '../internal/editor/model/index.js';
import { cleanPastedHTML } from './core/clean-html.js';
import { readTableRows } from './core/table-rows.js';
import { renderDocument } from './core/render-html.js';
import { getDefaultComposerSchema, ownSchema } from './core/schema.js';

/** A node of the composer value (JSON in the format of ProseMirror). */
export type HTMLValue = {
	type: string;
	content?: HTMLValue[];
	attrs?: Record<string, unknown>;
	marks?: { type: string; attrs?: Record<string, unknown> }[];
	text?: string;
};

export type HTMLOptions = {
	/** The schema of the value. @default the default schema of the composer */
	schema?: Schema;
};

/**
 * Writes a composer value as HTML, with the `toDOM` of the schema. It needs no DOM, thus it
 * runs on the server. Unsafe link and image URLs are left out.
 */
export function toHTML(value: HTMLValue, options: HTMLOptions = {}): string {
	const schema = options.schema ? ownSchema(options.schema) : getDefaultComposerSchema();
	return renderDocument(schema.nodeFromJSON(value));
}

export type FromHTMLOptions = HTMLOptions & {
	/**
	 * The document that parses the HTML. Give one on the server (from a DOM library). In a
	 * browser the default is a new inert document, thus no script runs and no image loads.
	 */
	document?: Document;
};

/**
 * Reads HTML into a composer value. Only what the schema knows stays: styles, scripts, classes
 * and unknown elements go, and unsafe URLs go with them.
 */
export function fromHTML(html: string, options: FromHTMLOptions = {}): HTMLValue {
	const schema = options.schema ? ownSchema(options.schema) : getDefaultComposerSchema();
	const doc =
		options.document ??
		(typeof document !== 'undefined' ? document.implementation.createHTMLDocument('') : undefined);
	if (!doc) throw new Error('fromHTML needs a DOM. Give `document` on the server.');
	const container = doc.createElement('div');
	container.innerHTML = cleanPastedHTML(html);
	readTableRows(container, schema);
	return ProseMirrorDOMParser.fromSchema(schema).parse(container).toJSON() as HTMLValue;
}
