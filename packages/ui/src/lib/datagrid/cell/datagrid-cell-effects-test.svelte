<script lang="ts">
	import { DataGrid } from '../index.js';

	// `findTop` comes from the test, the only file that may touch Svelte's internals: it must run
	// while this component is initializing.
	type Props = { count: number; plain?: boolean; findTop: () => void };
	let { count, plain = false, findTop }: Props = $props();

	// svelte-ignore state_referenced_locally
	findTop();

	const cells = $derived(Array.from({ length: count }, (_, i) => i));
</script>

<DataGrid.Root aria-label="Effect budget">
	<DataGrid.Header>
		<DataGrid.Row>
			<DataGrid.Column id="a" textValue="A"
				><DataGrid.ColumnHeaderCell>A</DataGrid.ColumnHeaderCell></DataGrid.Column
			>
		</DataGrid.Row>
	</DataGrid.Header>
	<DataGrid.Body>
		<DataGrid.Row id="r">
			{#each cells as i (i)}
				{#if plain}
					<div>{i}</div>
				{:else}
					<DataGrid.Cell>{i}</DataGrid.Cell>
				{/if}
			{/each}
		</DataGrid.Row>
	</DataGrid.Body>
</DataGrid.Root>
