/**
 * The text form of a value with mentions, and the plain text that a field shows.
 *
 * A value is a list of segments: plain text and tokens. The default markup writes a token as
 * `@[Ana Gómez](user:42)`, the trigger first, then the label in brackets and the id in
 * parentheses. The markup is stable: the same segments always give the same string, and
 * `parseMentions(serializeMentions(segments))` gives the segments back.
 *
 * Escapes, all with a backslash:
 * - in a label: `\`, `[` and `]`;
 * - in an id: `\`, `(` and `)`;
 * - in plain text: a trigger that comes right before `[`, so that typed text never reads as a
 *   token. The trigger and the backslashes after it get one more backslash
 *   (`@[` -> `@\[`, `@\[` -> `@\\[`), and nothing else in plain text changes.
 */

/** A mention: what the user picked, and what the value keeps. */
export type MentionToken<TData = unknown> = {
	/** The trigger that started the mention, for example `@` or `#`. */
	trigger: string;
	/** The id of the mentioned thing. `parseMentions` always gives it back as a string. */
	id: string | number;
	/** The text that the user sees. */
	label: string;
	/** More data for the app. The default markup does not write it. */
	data?: TData;
};

/** One part of a value: plain text or a token. */
export type MentionSegment = string | MentionToken;

/** Where a token is in the plain text of a field: `[start, end)`, in UTF-16 code units. */
export type MentionRange = {
	start: number;
	end: number;
	token: MentionToken;
};

export type ParseMentionsOptions = {
	/**
	 * The trigger strings to read. Without them, any one character that is not a letter, a digit,
	 * a space, a backslash or a bracket can start a token.
	 */
	triggers?: readonly string[];
};

const LABEL_ESCAPES = /[\\[\]]/g;
const ID_ESCAPES = /[\\()]/g;

function escapeLabel(label: string): string {
	return label.replace(LABEL_ESCAPES, (char) => `\\${char}`);
}

function escapeId(id: string): string {
	return id.replace(ID_ESCAPES, (char) => `\\${char}`);
}

function isDefaultTrigger(char: string): boolean {
	return /^[^\p{L}\p{N}\s\\[\]()]$/u.test(char);
}

/** The trigger that ends at `index` (exclusive) in `text`, or null. Longest trigger first. */
function triggerEndingAt(
	text: string,
	index: number,
	triggers: readonly string[] | undefined
): string | null {
	if (triggers) {
		for (const trigger of triggers) {
			if (trigger && index >= trigger.length && text.endsWith(trigger, index)) return trigger;
		}
		return null;
	}
	// A surrogate pair is one character, for an emoji trigger.
	const code = text.charCodeAt(index - 1);
	const start = code >= 0xdc00 && code <= 0xdfff && index >= 2 ? index - 2 : index - 1;
	const char = text.slice(start, index);
	return start >= 0 && isDefaultTrigger(char) ? char : null;
}

function sortedTriggers(triggers: readonly string[] | undefined) {
	return triggers ? [...triggers].sort((a, b) => b.length - a.length) : undefined;
}

/** Adds the backslashes that keep plain text from reading as a token. */
function escapePlain(text: string, triggers: readonly string[] | undefined): string {
	let out = '';
	let index = 0;
	while (index < text.length) {
		const bracket = text.indexOf('[', index);
		if (bracket === -1) break;
		// Walk back over the backslashes that come right before the bracket.
		let slashes = bracket;
		while (slashes > index && text[slashes - 1] === '\\') slashes -= 1;
		if (triggerEndingAt(text, slashes, triggers)) {
			out += `${text.slice(index, slashes)}\\${text.slice(slashes, bracket + 1)}`;
		} else {
			out += text.slice(index, bracket + 1);
		}
		index = bracket + 1;
	}
	return out + text.slice(index);
}

/** Writes one token with the default markup: `@[Ana Gómez](user:42)`. */
export function serializeMentionToken(token: MentionToken): string {
	return `${token.trigger}[${escapeLabel(token.label)}](${escapeId(String(token.id))})`;
}

/**
 * Writes the segments as one string with the default markup, `@[label](id)`.
 *
 * Adjacent plain strings are joined. The `data` of a token is not written: keep it in your own
 * store, by id, when you need it after a parse.
 */
export function serializeMentions(
	segments: readonly MentionSegment[],
	options: ParseMentionsOptions = {}
): string {
	const triggers = sortedTriggers(options.triggers);
	let plain = '';
	let out = '';
	for (const segment of segments) {
		if (typeof segment === 'string') {
			plain += segment;
			continue;
		}
		out += escapePlain(plain, triggers);
		plain = '';
		out += serializeMentionToken(segment);
	}
	return out + escapePlain(plain, triggers);
}

/** Reads `[...]` or `(...)` at `index`, with escapes. Gives the text and the index after it. */
function readEnclosed(
	text: string,
	index: number,
	open: string,
	close: string
): { value: string; next: number } | null {
	if (text[index] !== open) return null;
	let value = '';
	let cursor = index + 1;
	while (cursor < text.length) {
		const char = text[cursor];
		if (char === '\\' && cursor + 1 < text.length) {
			value += text[cursor + 1];
			cursor += 2;
			continue;
		}
		if (char === close) return { value, next: cursor + 1 };
		if (char === open) return null;
		value += char;
		cursor += 1;
	}
	return null;
}

/**
 * Reads a string written with the default markup back into segments. Text that is not a full
 * token stays plain text. An id always comes back as a string.
 */
export function parseMentions(value: string, options: ParseMentionsOptions = {}): MentionSegment[] {
	const triggers = sortedTriggers(options.triggers);
	const segments: MentionSegment[] = [];
	let plain = '';
	let index = 0;

	function pushPlain() {
		if (plain) segments.push(plain);
		plain = '';
	}

	while (index < value.length) {
		const bracket = value.indexOf('[', index);
		if (bracket === -1) break;
		let slashes = bracket;
		while (slashes > index && value[slashes - 1] === '\\') slashes -= 1;
		const trigger = triggerEndingAt(value, slashes, triggers);
		// A trigger that started before `index` belongs to text that was already read.
		if (!trigger || slashes - trigger.length < index) {
			plain += value.slice(index, bracket + 1);
			index = bracket + 1;
			continue;
		}
		const escapes = bracket - slashes;
		if (escapes > 0) {
			// An escaped sequence: one backslash less, and the bracket is plain text.
			plain += value.slice(index, slashes) + '\\'.repeat(escapes - 1) + '[';
			index = bracket + 1;
			continue;
		}
		const label = readEnclosed(value, bracket, '[', ']');
		const id = label ? readEnclosed(value, label.next, '(', ')') : null;
		if (!label || !id) {
			plain += value.slice(index, bracket + 1);
			index = bracket + 1;
			continue;
		}
		plain += value.slice(index, bracket - trigger.length);
		pushPlain();
		segments.push({ trigger, id: id.value, label: label.value });
		index = id.next;
	}
	plain += value.slice(index);
	pushPlain();
	return segments;
}

/**
 * Reads one token of the default markup that starts at `index`: a trigger, then `[label](id)`.
 * Gives the token and the index after it, or null when no full token starts there. A host with
 * its own syntax around the markup (Markdown, say) uses it to read a token where it finds one.
 */
export function readMentionToken(
	value: string,
	index: number,
	options: ParseMentionsOptions = {}
): { token: MentionToken; end: number } | null {
	const triggers = sortedTriggers(options.triggers);
	let trigger: string | null = null;
	if (triggers) {
		trigger = triggers.find((candidate) => candidate && value.startsWith(candidate, index)) ?? null;
	} else {
		const code = value.charCodeAt(index);
		const char = value.slice(index, index + (code >= 0xd800 && code <= 0xdbff ? 2 : 1));
		trigger = isDefaultTrigger(char) ? char : null;
	}
	if (!trigger) return null;
	const label = readEnclosed(value, index + trigger.length, '[', ']');
	const id = label ? readEnclosed(value, label.next, '(', ')') : null;
	if (!label || !id) return null;
	return { token: { trigger, id: id.value, label: label.value }, end: id.next };
}

/** The default text of a token in a field: the trigger, then the label. */
export function defaultMentionTokenText(token: MentionToken): string {
	return `${token.trigger}${token.label}`;
}

/** Makes the plain text of a field and the ranges of its tokens from segments. */
export function mentionSegmentsToText(
	segments: readonly MentionSegment[],
	getTokenText: (token: MentionToken) => string = defaultMentionTokenText
): { text: string; ranges: MentionRange[] } {
	let text = '';
	const ranges: MentionRange[] = [];
	for (const segment of segments) {
		if (typeof segment === 'string') {
			text += segment;
			continue;
		}
		const start = text.length;
		text += getTokenText(segment);
		ranges.push({ start, end: text.length, token: segment });
	}
	return { text, ranges };
}

/** Splits the plain text of a field at its token ranges. The ranges must be sorted. */
export function mentionTextToSegments(
	text: string,
	ranges: readonly MentionRange[]
): MentionSegment[] {
	const segments: MentionSegment[] = [];
	let cursor = 0;
	for (const range of ranges) {
		if (range.start > cursor) segments.push(text.slice(cursor, range.start));
		segments.push(range.token);
		cursor = range.end;
	}
	if (cursor < text.length) segments.push(text.slice(cursor));
	return segments;
}
