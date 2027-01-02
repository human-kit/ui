<script lang="ts">
	import { Reasoning } from '../index.js';
	import type { ReasoningRootProps } from '../types.js';

	let props: ReasoningRootProps = $props();
</script>

<Reasoning.Root {...props} data-testid="root">
	<Reasoning.Trigger data-testid="trigger">Thinking</Reasoning.Trigger>
	<Reasoning.Content data-testid="content">
		<button type="button" data-testid="inside">Source</button>
	</Reasoning.Content>
</Reasoning.Root>
