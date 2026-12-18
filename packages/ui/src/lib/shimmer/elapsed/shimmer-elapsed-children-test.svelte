<script lang="ts">
	import { Shimmer } from '../index.js';

	let { active = true }: { active?: boolean } = $props();
</script>

<Shimmer.Root {active} data-testid="root">
	<Shimmer.Elapsed data-testid="elapsed">
		{#snippet children({ seconds, text, active })}{active
				? `Thinking for ${text}`
				: `Thought for ${text} (${seconds})`}{/snippet}
	</Shimmer.Elapsed>
</Shimmer.Root>
