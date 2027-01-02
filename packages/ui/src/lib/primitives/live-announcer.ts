/**
 * One polite live region per document, shared by every component that announces a short status
 * (a button that goes pending, say).
 *
 * A live region per component was a `role="status"` element next to every button: inside a
 * `tablist` or a `menu` it broke the required children of the role (axe
 * `aria-required-children`), and on a page of a thousand buttons it was a thousand extra
 * elements for an announcement that almost never happens. The shared region is made on the
 * first announcement, at the end of `<body>`, where no composite widget contains it.
 */

const REGION_ATTRIBUTE = 'data-live-announcer';

// A region that appears together with its text is often not read: the screen reader starts to
// watch it only once it exists. The first message waits this long after the region is made.
const FIRST_MESSAGE_DELAY_MS = 100;

const regions = new WeakMap<Document, HTMLElement>();
// The last message of each document, which a clear can take back before its first write.
const latest = new WeakMap<Document, string>();

function createRegion(ownerDocument: Document): HTMLElement {
	const region = ownerDocument.createElement('div');
	const attributes = {
		[REGION_ATTRIBUTE]: '',
		role: 'status',
		'aria-live': 'polite',
		'aria-atomic': 'true',
		// Fixed, not absolute: an absolute element inside a scroll container made Chrome promote the
		// content around it to its own layer, which blurred its text (see `visuallyHiddenStyle`).
		style:
			'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;'
	};
	for (const [name, value] of Object.entries(attributes)) region.setAttribute(name, value);
	ownerDocument.body.append(region);
	regions.set(ownerDocument, region);
	return region;
}

function write(region: HTMLElement, message: string) {
	// A new node, not new text in the same node: some screen readers skip a text change that
	// repeats the last message.
	const node = region.ownerDocument.createElement('div');
	node.textContent = message;
	region.replaceChildren(node);
}

/** Announces `message` politely. Does nothing outside a browser. */
export function announcePolite(message: string, ownerDocument?: Document | null) {
	const doc = ownerDocument ?? (typeof document === 'undefined' ? null : document);
	if (!doc?.body) return;

	latest.set(doc, message);
	const existing = regions.get(doc);
	if (existing?.isConnected) return write(existing, message);
	const region = createRegion(doc);
	setTimeout(() => {
		const current = latest.get(doc);
		if (current) write(region, current);
	}, FIRST_MESSAGE_DELAY_MS);
}

/**
 * Clears the region if it still says `message`, so that a stale status (a button that is no
 * longer pending) does not stay for the virtual cursor to find.
 */
export function clearAnnouncement(message: string, ownerDocument?: Document | null) {
	const doc = ownerDocument ?? (typeof document === 'undefined' ? null : document);
	if (!doc || latest.get(doc) !== message) return;
	latest.set(doc, '');
	regions.get(doc)?.replaceChildren();
}
