<script>
	// The group of a series, for the browser: the pair of `series.svelte`. It has no content for
	// Svelte: `points.attach` makes the elements, or takes those of the server as they are. Svelte
	// does not look at the children of an element without content, thus a hydration costs nothing
	// for each point, and a browser bundle has no code for the markup.
	/** @type {import('svelte').ComponentProps<typeof import('./series.js').default>} */
	let { name, symbol, index, points } = $props();
</script>

<g
	role="group"
	aria-label={name || undefined}
	data-series={name || undefined}
	data-symbol={symbol}
	{@attach points.attach(() => index)}
></g>
