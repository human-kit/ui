<script lang="ts">
	import { Tooltip } from '../index.js';

	type Props = {
		triggerClass?: string;
		contentClass?: string;
		extra?: boolean;
		disabled?: boolean;
		onTriggerClick?: (event: MouseEvent) => void;
	};

	let {
		triggerClass = 'trigger',
		contentClass = 'panel',
		extra = false,
		disabled = false,
		onTriggerClick
	}: Props = $props();
</script>

<Tooltip.Root defaultOpen>
	<Tooltip.Trigger
		data-testid="trigger"
		class={triggerClass}
		aria-describedby="hint"
		{disabled}
		onclick={onTriggerClick}
		{...extra ? { 'data-extra': 'yes', title: 'Extra' } : {}}
	>
		{#snippet children({ open })}
			<span data-testid="state">{open ? 'open' : 'closed'}</span>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content
		data-testid="content"
		class={contentClass}
		{...{ role: 'status' } as Record<string, unknown>}
		{...extra ? { 'data-extra': 'yes' } : {}}
	>
		Save the document
	</Tooltip.Content>
</Tooltip.Root>
<span id="hint">A hint</span>
