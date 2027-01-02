/*
 * The list in `ComboBox.Popover` and `Select.Popover`. The panel gets the room of its side, and a
 * list that scrolls on its own must get what the padding and the border of the panel leave of it,
 * or both scroll. A flex column does that.
 */

/** Fits the list into the panel while it is open. It gives the inline style of the panel. */
export function fitList(
	list: () => HTMLElement | null,
	style: () => string | null | undefined
): () => string | null | undefined {
	let column = $state(false);

	$effect(() => {
		const element = list();
		if (!element) return;
		const { maxHeight, overflowY } = getComputedStyle(element);
		// Without a scroll of its own, the panel is what scrolls, and the list keeps its height.
		if (overflowY !== 'auto' && overflowY !== 'scroll') return;

		const previous = element.style.maxHeight;
		// `floating` reads this to find the part of the panel that scrolls.
		element.style.maxHeight =
			maxHeight === 'none'
				? 'var(--available-height)'
				: `min(${maxHeight}, var(--available-height))`;
		column = true;

		return () => {
			element.style.maxHeight = previous;
			column = false;
		};
	});

	// The style of the application comes last, thus its own `display` wins.
	return () => (column ? `display:flex;flex-direction:column;${style() ?? ''}` : style());
}
