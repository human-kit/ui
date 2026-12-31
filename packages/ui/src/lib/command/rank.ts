import { foldForSearch } from '../primitives/text.js';
import type { CommandItem } from './types.js';

const WORD_BREAK = /[\s\-_/.:,()]+/;

/** How well one word of the query agrees with a text: 0 for not at all. */
function scoreText(text: string, word: string): number {
	const at = text.indexOf(word);
	if (at === 0) return text.length === word.length ? 1 : 0.9;
	if (at > 0) return WORD_BREAK.test(text[at - 1]) ? 0.8 : 0.5;
	// The first letters of the words: "gp" finds "Go to project" and "Git push".
	if (word.length < 2) return 0;
	const words = text.split(WORD_BREAK).filter(Boolean);
	let found = 0;
	for (const part of words) if (part[0] === word[found]) found += 1;
	return found === word.length ? 0.6 : 0;
}

/**
 * The default filter of the command menu. It returns 0 to hide an item, and a greater number for a
 * better match.
 *
 * Each word of the query must agree with some text of the item, in any order. The label counts the
 * most, then the keywords, then the group and the description. Letter case and accents do not count.
 */
export function commandScore(item: CommandItem, query: string): number {
	const label = foldForSearch(item.label);
	const whole = foldForSearch(query).trim();
	const keywords = (item.keywords ?? []).map(foldForSearch);
	const rest = foldForSearch(`${item.group ?? ''} ${item.description ?? ''}`);
	let total = 0;
	const words = whole.split(/\s+/);
	for (const word of words) {
		const score = Math.max(
			scoreText(label, word),
			0.7 * Math.max(0, ...keywords.map((keyword) => scoreText(keyword, word))),
			rest.includes(word) ? 0.2 : 0
		);
		if (score === 0) return 0;
		total += score;
	}
	// The words as the user wrote them, one after the other, are better than the same words apart.
	return total / words.length + (words.length > 1 ? scoreText(label, whole) : 0);
}
