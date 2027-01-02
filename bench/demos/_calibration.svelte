<!-- The calibration workload: plain elements, no library. Its time says how fast the machine
	and the Svelte of the run are, and every timing is stored divided by it too. -->
<script>
	let { tick = 0 } = $props();
	let clicks = $state(0);
	const rows = Array.from({ length: 10 }, (_, i) => i);
</script>

<div>
	{#each rows as row (row)}
		<button type="button" class:odd={(row + tick) % 2} onclick={() => clicks++}>
			<span>Row {row}</span>
			<span>{row + tick + clicks}</span>
		</button>
	{/each}
</div>
