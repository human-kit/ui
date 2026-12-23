/**
 * Rehype plugin: wrap each table of a page in a `div.table-scroll`.
 *
 * A table does not shrink below the width of its widest words and code, so on a phone it
 * would make the whole page scroll sideways. The wrapper scrolls inside its own box instead
 * (see `.table-scroll` in theme.css, which also draws the edges that show there is more).
 *
 * @returns {(tree: any) => void} a rehype transformer
 */
export function rehypeTableScroll() {
	return (/** @type {any} */ tree) => {
		/** @param {any} node */
		const walk = (node) => {
			if (!Array.isArray(node.children)) return;
			node.children = node.children.map((/** @type {any} */ child) => {
				if (child?.type === 'element' && child.tagName === 'table') {
					return {
						type: 'element',
						tagName: 'div',
						properties: { className: ['table-scroll'] },
						children: [child]
					};
				}
				walk(child);
				return child;
			});
		};
		walk(tree);
	};
}
