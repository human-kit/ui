<script lang="ts">
	import { Dialog } from '../../dialog/index.js';
	import { Popover } from '../index.js';
</script>

{#each ['First', 'Second'] as name (name)}
	<Popover.Root>
		<Popover.Trigger>{name}</Popover.Trigger>
		<Popover.Content aria-label="{name} panel" nonModal>{name} text</Popover.Content>
	</Popover.Root>
{/each}
<Dialog.Root>
	<Dialog.Trigger>Edit</Dialog.Trigger>
	<Dialog.Portal><Dialog.Content aria-label="Edit panel">Text</Dialog.Content></Dialog.Portal>
</Dialog.Root>
