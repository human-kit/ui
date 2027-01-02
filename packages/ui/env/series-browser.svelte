<script>
	// The group of a series, for the browser: the pair of `series.svelte`. It has no content for
	// Svelte: `points.attach` makes the elements, or takes those of the server as they are. Svelte
	// does not look at the children of an element without content, thus a hydration costs nothing
	// for each point, and a browser bundle has no code for the markup.
	/** @type {import('svelte').ComponentProps<typeof import('./series.js').default>} */
	let { name, symbol, index, points } = $props();
	// Made one time: it holds the elements of the last pass. Svelte 5.31 makes an attachment again
	// each time that it runs, and a call in the markup gave a new one with no elements.
	// svelte-ignore state_referenced_locally
	const attach = points.attach(() => index);
</script>

<g
	role="group"
	aria-label={name || undefined}
	data-series={name || undefined}
	data-symbol={symbol}
	{@attach attach}
></g>
