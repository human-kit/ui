import type { Node as ProseMirrorNode } from 'prosemirror-model';

/**
 * Whether the document shows nothing to send: no text but spaces, and no node but empty
 * blocks and line breaks. An image or a mention is content.
 */
export function isDocBlank(doc: ProseMirrorNode): boolean {
	const lineBreak = doc.type.schema.nodes.hardBreak;
	let blank = true;
	doc.descendants((node) => {
		if (!blank) return false;
		if (node.isText) blank = !node.text?.trim();
		else if (node.isLeaf && node.type !== lineBreak) blank = false;
		return blank;
	});
	return blank;
}
