<script lang="ts">
	import { Collapsible } from '../index.js';

	type CollapsibleTestProps = {
		controlled?: boolean;
		open?: boolean;
		defaultOpen?: boolean;
		disabled?: boolean;
		forceMount?: boolean;
		showControls?: boolean;
		applyChanges?: boolean;
		triggerProps?: Record<string, unknown>;
	};

	let {
		controlled = false,
		open = false,
		defaultOpen = false,
		disabled = false,
		forceMount = false,
		showControls = false,
		applyChanges = true,
		triggerProps = {}
	}: CollapsibleTestProps = $props();

	let currentOpen = $state((() => open)());
	let changeLog = $state<boolean[]>([]);

	function handleOpenChange(next: boolean) {
		if (applyChanges) {
			currentOpen = next;
		}
		changeLog = [...changeLog, next];
	}
</script>

{#snippet collapsibleParts()}
	<Collapsible.Trigger {...triggerProps} data-testid="trigger">Details</Collapsible.Trigger>
	<Collapsible.Panel {forceMount} data-testid="panel">Panel content</Collapsible.Panel>
{/snippet}

{#if controlled}
	<!--
		`controlledOpen` makes the intent explicit: the parent owns the state and applies
		changes from `onOpenChange`, so the component must not write back. Without it this
		is just a two-way binding, and `bind:open` would apply the change regardless of
		what the handler decides.
	-->
	<Collapsible.Root
		bind:open={currentOpen}
		controlledOpen
		{disabled}
		onOpenChange={handleOpenChange}
		data-testid="root"
	>
		{@render collapsibleParts()}
	</Collapsible.Root>
{:else}
	<Collapsible.Root {defaultOpen} {disabled} onOpenChange={handleOpenChange} data-testid="root">
		{@render collapsibleParts()}
	</Collapsible.Root>
{/if}

{#if showControls}
	<button type="button" data-testid="set-open" onclick={() => (currentOpen = true)}>
		Set open
	</button>
	<button type="button" data-testid="set-closed" onclick={() => (currentOpen = false)}>
		Set closed
	</button>
{/if}

<output data-testid="open-state">{String(currentOpen)}</output>
<output data-testid="change-log">{JSON.stringify(changeLog)}</output>
