<script lang="ts">
	import { Grid } from './index.js';

	let { box = '', class: name, style }: { box?: string; class?: string; style?: string } = $props();
	const items = Array.from({ length: 300 }, (_, id) => ({ id, name: `Row ${id}` }));
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- a fixed style sheet. -->
	{@html `<style>.tall{height:240px}.fill{flex:1 1 0;min-height:0}.full{height:100%}.limit{max-height:160px}.own{max-height:inherit}.least{min-height:80px}</style>`}
</svelte:head>

<div data-testid="box" style={box}>
	<Grid {items} aria-label="Rows" rowHeight={32} class={name} {style} />
</div>
