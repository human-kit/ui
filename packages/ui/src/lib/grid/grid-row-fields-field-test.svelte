<script lang="ts">
	let { label, value }: { label: string; value: string } = $props();
	let draft = $state<string>();
</script>

<input
	aria-label={label}
	data-draft={draft}
	value={draft ?? value}
	oninput={(event) => (draft = event.currentTarget.value)}
/>
