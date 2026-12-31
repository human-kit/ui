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

// The rules of `setLink` are wider than the one above, because its text is given as an address:
// a host in any script or in punycode, with any ending. Regex literals, so that a bundler can
// drop them from an entry that does not set links.
const HOST = /^(?:[\p{L}\p{M}\p{N}-]+\.)+(xn--[a-z0-9-]+|\p{L}[\p{L}\p{M}]+)(?::\d+)?(?=[/?#]|$)/iu;
const EMAIL = /^[^\s@/\\?#:]+@(?:[\p{L}\p{M}\p{N}-]+\.)+(xn--[a-z0-9-]+|\p{L}[\p{L}\p{M}]+)$/iu;

// The endings for which a person who writes `name.ending` means a file. Some are also
// top-level domains (`md`, `py`, `mov`, `zip`). `pl`, `rs` and `sh` are not here: `allegro.pl`,
// `docs.rs` and `bun.sh` are sites that people link.
const FILE_ENDING =
	/^(?:md|mdx|txt|rtf|csv|pdf|doc|docx|xls|xlsx|ppt|pptx|odt|ods|odp|html|htm|php|asp|aspx|jsp|cgi|js|mjs|cjs|jsx|ts|tsx|svelte|vue|css|scss|py|json|xml|yaml|yml|toml|png|jpg|jpeg|gif|webp|avif|svg|ico|bmp|heic|mp3|mp4|wav|ogg|mov|webm|zip|rar|tar|gz|exe|msi|dmg|apk|iso)$/i;

/**
 * The address that `setLink` writes. A host, such as `clinica.ar/turnos`, gets `https://` and an
 * email address gets `mailto:`, because both would be relative links without it. Any other text
 * stays as it is: a relative path, an anchor, a query, a file name or a URL with a protocol.
 */
export function withLinkProtocol(url: string): string {
	const trimmed = url.trim();
	if (BARE_DOMAIN.test(trimmed)) return `https://${trimmed}`;
	const email = EMAIL.exec(trimmed);
	if (email) return FILE_ENDING.test(email[1]) ? trimmed : `mailto:${trimmed}`;
	const host = HOST.exec(trimmed);
	if (!host) return trimmed;
	// A file has no path after its name, thus `obsidian.md/download` is a site.
	const isFile = FILE_ENDING.test(host[1]) && trimmed[host[0].length] !== '/';
	return isFile ? trimmed : `https://${trimmed}`;
}

/** The text of a new link: an email address shows as the user gave it, without `mailto:`. */
export function linkText(given: string, href: string): string {
	return href === `mailto:${given.trim()}` ? given.trim() : href;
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
