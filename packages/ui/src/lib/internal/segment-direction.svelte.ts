import { getContext, setContext } from 'svelte';
import { focusWithModality } from '../primitives/input-modality.js';
import { followRtl, isRtl } from './rtl.js';

const REVERSED = /* @__PURE__ */ Symbol();

/**
 * For the group of the segments, a flex row. In a right-to-left page the browser still paints a date
 * or a time from left to right, with the day period at the left. The exception is a date whose
 * separators have more than one character, the right-to-left mark of Arabic or the space of Czech, or
 * are a hyphen between Arabic digits, as in Sorani.
 *
 * Returns the style of a reversed row, with the segments at the side of the group where they were.
 * It goes after the style of the app: a `style:` directive takes the value of the app away also when
 * it has none.
 */
export function reverseSegmentRow(
	group: () => Element | null,
	segments: () => readonly { type: string; text: string }[] = () => [],
	locale?: () => string
) {
	let style = $state('');
	const keepsOrder = $derived(
		segments().some(
			({ type, text }, index, { length }) =>
				type === 'literal' &&
				index < length - 1 &&
				(text[1] || (text === '-' && (1).toLocaleString(locale?.()) === '\u0661'))
		)
	);
	// The element has no direction before it is in the page.
	$effect(() => {
		const element = group();
		// `flex-start` follows the row, and `start` follows the page. Chrome 161 computes `flex-start` as
		// `flow-start`.
		style =
			element && followRtl(element) && !keepsOrder
				? `;flex-direction:row-reverse;justify-content:${getComputedStyle(element)
						.justifyContent.replace(/(flex|flow)-/, '')
						.replace('normal', 'start')}`
				: '';
	});
	setContext(REVERSED, () => style);
	return (own: string | null | undefined) => (style ? (own ?? '') + style : own);
}

/** For a segment of a time: whether its row is reversed. */
export const useReversedRow = () => getContext<(() => string) | undefined>(REVERSED);

/**
 * Moves the focus to the one of `elements` at the side of an arrow key, and from the last one to
 * `after`. They are in the order of the document, which is the one on the screen in a left-to-right
 * page. In a right-to-left page their place tells the order, one row after the other. From an
 * element that is not in the list, such as the trigger, it goes to the last one.
 */
export function focusAtSide(
	event: KeyboardEvent,
	elements: Iterable<HTMLElement>,
	after?: HTMLElement | null
) {
	const from = event.currentTarget as HTMLElement;
	const rtl = isRtl(from);
	let list = [...elements];
	if (rtl) {
		const box = (element: Element) => element.getBoundingClientRect();
		// A hidden one has no place.
		list = list
			.filter((element) => box(element).width)
			.sort((a, b) => {
				const first = box(a);
				const second = box(b);
				const isOtherRow = first.bottom <= second.top || second.bottom <= first.top;
				return isOtherRow ? first.top - second.top : second.left - first.left;
			});
	}
	const index = list.indexOf(from);
	const target =
		(event.key === 'ArrowLeft') === rtl
			? (list[index + 1] ?? after)
			: list[(index < 0 ? list.length : index) - 1];
	if (target) focusWithModality(target, 'keyboard');
}

/** `focusAtSide` for the segments of a picker. It finds them also in a shadow root. */
export function focusSegmentAtSide(event: KeyboardEvent, id: string, trigger?: HTMLElement | null) {
	const tree = (event.currentTarget as Element).getRootNode() as Document | ShadowRoot;
	const segments = tree
		.getElementById(id)
		?.querySelectorAll<HTMLElement>('[contenteditable][role="spinbutton"]');
	focusAtSide(event, segments ?? [], trigger);
}
