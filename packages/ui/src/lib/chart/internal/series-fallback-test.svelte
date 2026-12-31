<script lang="ts">
	// The file that a bundler without the `browser` condition uses, on a server and in a browser.
	import Series from '../../../../env/series.svelte';

	let { onattach }: { onattach?: (group: Element) => void } = $props();

	const points = {
		read: () => ({
			paths: [{ d: 'M0,0', 'data-line': '' }],
			points: [0, 1],
			tag: 'circle',
			attributes: (i: number) => ({ cx: i, 'aria-label': `"${i}" < & >`, 'data-none': undefined })
		}),
		attach: () => (group: Element) => onattach?.(group)
	};
</script>

<svg><Series name="A" index={0} {points} /></svg>
