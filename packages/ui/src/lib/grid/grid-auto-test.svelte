<script lang="ts">
	import { Grid } from './index.js';

	let { later = false }: { later?: boolean } = $props();
	const rows = [
		{ id: 1000, unitPrice: 1234.5, created_at: new Date(2026, 0, 2), tags: ['a'], name: 'Ada' }
	];
	// The first value only: the rows can come later.
	// svelte-ignore state_referenced_locally
	let items = $state.raw(later ? [] : rows);
	Object.assign(globalThis, { autoTest: { load: () => (items = rows) } });
</script>

<Grid {items} aria-label="Auto" locale="es-AR" style="height:200px;width:800px" />
