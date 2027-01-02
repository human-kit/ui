<script>
	// The group of a series of a chart mark. The `#series` subpath import (see `imports` in
	// package.json) gives this file to a server, and `series-browser.svelte` to a browser build.
	// This one also works in a browser: a bundler without the `browser` condition uses it.
	import { browser } from '#env';

	/** @type {import('svelte').ComponentProps<typeof import('./series.js').default>} */
	let { name, symbol, index, points } = $props();
	// Made one time: see `series-browser.svelte`.
	// svelte-ignore state_referenced_locally
	const attach = browser && points.attach(() => index);

	/** @param {unknown} value */
	const escape = (value) =>
		`${value}`.replace(/[&"<]/g, (c) => (c === '&' ? '&amp;' : c === '"' ? '&quot;' : '&lt;'));

	/** @type {(tag: string, attributes: Record<string, unknown>) => string} */
	function element(tag, attributes) {
		const text = Object.entries(attributes).map(([name, value]) =>
			value == null ? '' : ` ${name}="${escape(value)}"`
		);
		return `<${tag}${text.join('')}></${tag}>`;
	}

	/**
	 * Takes the path, the place and the size from a shape without a place. On a server, a part before
	 * the mark can read a scale before the scale knows the rows of the mark: then it has no category.
	 * The browser draws these shapes at hydration.
	 * @param {Record<string, unknown>} attributes
	 */
	function placed(attributes) {
		const names = Object.keys(attributes).filter(
			(name) => name === 'd' || (typeof attributes[name] === 'number' && name !== 'tabindex')
		);
		// The outline of an area without places starts with a line, not with a move.
		if (!names.some((name) => /NaN|^L/.test(`${attributes[name]}`))) return attributes;
		return { ...attributes, ...Object.fromEntries(names.map((name) => [name, undefined])) };
	}

	function markup() {
		// In a hydration, Svelte goes past the elements of the server when the text is not empty.
		if (browser) return ' ';
		const { paths, points: list, tag, attributes } = points.read(index);
		return [
			...paths.map((path) => element('path', placed(path))),
			...list.map((_, i) => element(tag, placed(attributes(i))))
		].join('');
	}
</script>

<g
	role="group"
	aria-label={name || undefined}
	data-series={name || undefined}
	data-symbol={symbol}
	{@attach attach}
>
	<!-- eslint-disable-next-line svelte/no-unused-svelte-ignore -- Svelte reads it at run time -->
	<!-- svelte-ignore hydration_html_changed -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- the markup of the chart, with its values escaped -->
	{@html markup()}
</g>
