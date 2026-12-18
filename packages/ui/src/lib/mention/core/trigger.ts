/**
 * Finds the trigger and the query at the caret, from the text before the caret alone. No DOM:
 * any host (a native field, a rich text editor) gives the text and reads the result.
 */

/** The rules of one trigger. */
export type MentionTriggerRules = {
	/** The trigger string, for example `@`, `#`, `/`, `:` or `$`. */
	char: string;
	/**
	 * The maximum length of the query. A longer query is not a mention, and the suggestions close.
	 * @default 32
	 */
	maxLength?: number;
	/**
	 * Lets the query hold spaces, for example `@Ana Gómez`. The query still cannot start with a
	 * space or hold a line break.
	 * @default false
	 */
	allowSpaces?: boolean;
	/**
	 * Tells if the character before the trigger lets the trigger start a mention. The default
	 * accepts a space and a punctuation mark. The start of the text always counts.
	 */
	boundary?: (charBefore: string) => boolean;
};

/** A trigger that the text before the caret ends with, and its query. */
export type MentionMatch = {
	/** The trigger string. */
	trigger: string;
	/** The text between the trigger and the caret. */
	query: string;
	/** The index of the trigger in the text that was searched. */
	start: number;
	/** The number of characters from the trigger to the caret: the text that a pick replaces. */
	length: number;
};

export const DEFAULT_MENTION_MAX_LENGTH = 32;

/** The default boundary: a space or a punctuation mark before the trigger. */
export function defaultMentionBoundary(charBefore: string): boolean {
	return /[\s\p{P}]/u.test(charBefore);
}

function matchOne(text: string, rules: MentionTriggerRules): MentionMatch | null {
	const { char } = rules;
	if (!char) return null;
	const maxLength = rules.maxLength ?? DEFAULT_MENTION_MAX_LENGTH;
	const boundary = rules.boundary ?? defaultMentionBoundary;
	const end = text.length;
	const lowest = Math.max(0, end - maxLength - char.length);

	for (let index = end - char.length; index >= lowest; index -= 1) {
		if (text.startsWith(char, index)) {
			const query = text.slice(index + char.length);
			if (query.length > maxLength) return null;
			if (rules.allowSpaces && /^\s/.test(query)) return null;
			if (index > 0 && !boundary(text[index - 1])) return null;
			return { trigger: char, query, start: index, length: end - index };
		}
		const current = text[index + char.length - 1];
		if (current === undefined) continue;
		// The query ends at a line break, and at a space unless the trigger allows spaces.
		if (current === '\n' || current === '\r') return null;
		if (!rules.allowSpaces && /\s/.test(current)) return null;
	}
	return null;
}

/**
 * Finds the mention that the text before the caret ends with. When more than one trigger
 * matches, the one nearest to the caret wins. Gives null when there is no mention.
 *
 * Rules, for each trigger:
 * - The trigger is at the start of the text, or after a character that `boundary` accepts.
 * - The query is at most `maxLength` characters, with no line break.
 * - The query holds no space, unless `allowSpaces` is set.
 * - Only the trigger nearest to the caret counts. When it breaks a rule, there is no mention.
 */
export function detectMentionTrigger(
	textBeforeCaret: string,
	triggers: readonly MentionTriggerRules[]
): MentionMatch | null {
	let best: MentionMatch | null = null;
	for (const rules of triggers) {
		const match = matchOne(textBeforeCaret, rules);
		if (!match) continue;
		// The trigger that ends nearest to the caret wins. When two end at the same place, the
		// longer one wins: `::` over the second `:` of it.
		const end = match.start + match.trigger.length;
		const bestEnd = best ? best.start + best.trigger.length : -1;
		if (!best || end > bestEnd || (end === bestEnd && match.trigger.length > best.trigger.length)) {
			best = match;
		}
	}
	return best;
}
