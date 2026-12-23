<script lang="ts" generics="Context">
	/** Gives the context at its place to the test. */
	let { get, take }: { get: () => Context; take: (context: Context) => void } = $props();

	// svelte-ignore state_referenced_locally
	take(get());
</script>
