// Protocols a link may use. A relative URL (no protocol) is also allowed.
const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const IMAGE_PROTOCOLS = new Set(['http:', 'https:', 'blob:']);

// The control characters and spaces that browsers strip before they read a protocol, so
// `java\tscript:` is still `javascript:` to them.
// eslint-disable-next-line no-control-regex
const IGNORED = /[\u0000-\u0020\u007f-\u009f]/g;

function protocolOf(url: string): string | null {
	const match = /^([a-z][a-z0-9+.-]*):/i.exec(url.replace(IGNORED, ''));
	return match ? match[1].toLowerCase() + ':' : null;
}

/**
 * Returns the URL when a link may point to it, or `null`. A relative URL is allowed; a
 * protocol must be http, https, mailto or tel. This drops `javascript:` and `data:` links.
 */
export function sanitizeLinkUrl(url: unknown): string | null {
	if (typeof url !== 'string') return null;
	const trimmed = url.trim();
	if (!trimmed) return null;
	const protocol = protocolOf(trimmed);
	return protocol === null || LINK_PROTOCOLS.has(protocol) ? trimmed : null;
}

// A host with a common top-level domain, or `www.`, and then a port, a path, a query or a
// fragment. It is narrow on purpose: `readme.md` and `report.pdf` are files, not domains.
const BARE_DOMAIN =
	/^(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}|(?:[a-z0-9-]+\.)+(?:(?:com|org|net|edu|gov|io|dev|app|co|info|biz|ai|me|xyz)|(?:com|co|org|net|gov|edu)\.[a-z]{2}))(?::\d+)?(?:[/?#]|$)/i;

/**
 * Adds `https://` to a text that clearly is a domain, such as `example.com/docs`. Any other text
 * stays as it is: a relative path, an anchor, `mailto:`, `tel:` or a URL with a protocol.
 */
export function withLinkProtocol(url: string): string {
	const trimmed = url.trim();
	return BARE_DOMAIN.test(trimmed) ? `https://${trimmed}` : trimmed;
}

/**
 * Whether a paste of this text over a selection links it: an address that says that it is one,
 * with a protocol or `www.`. A domain alone does not: `socket.io` or `main.app` are also names.
 */
export function isPastedLink(text: string): boolean {
	if (/\s/.test(text)) return false;
	return (
		/^(https?:\/\/|mailto:|tel:)./i.test(text) || (/^www\./i.test(text) && BARE_DOMAIN.test(text))
	);
}

/** Whether the text is one web or mail address, or a domain, and nothing else. */
export function isUrl(text: string): boolean {
	return !/\s/.test(text) && (/^(https?:\/\/|mailto:)./i.test(text) || BARE_DOMAIN.test(text));
}

/**
 * Returns the URL when an image may load it, or `null`: http, https, blob, a raster `data:`
 * image, or a relative URL. An SVG `data:` URL is dropped, because it can carry script.
 */
export function sanitizeImageUrl(url: unknown): string | null {
	if (typeof url !== 'string') return null;
	const trimmed = url.trim();
	if (!trimmed) return null;
	const protocol = protocolOf(trimmed);
	if (protocol === 'data:') {
		return /^data:image\/(png|gif|jpeg|webp|avif);/i.test(trimmed) ? trimmed : null;
	}
	return protocol === null || IMAGE_PROTOCOLS.has(protocol) ? trimmed : null;
}

/**
 * The stricter rule for an image in pasted HTML: http, https or a relative URL. A pasted
 * `data:` or `blob:` image belongs to the page it came from, and it can weigh megabytes.
 */
export function sanitizePastedImageUrl(url: unknown): string | null {
	const safe = sanitizeImageUrl(url);
	if (safe === null) return null;
	const protocol = protocolOf(safe);
	return protocol === 'data:' || protocol === 'blob:' ? null : safe;
}
