<!-- Parents that hold the state with a callback and no binding. -->
<script lang="ts">
	import Input from '../input/index.js';
	import { Popover } from '../popover/index.js';

	let open = $state(false);
	let user = $state({ name: 'Ana', role: 'Editor' });
</script>

<Popover.Root {open} onOpenChange={(next) => (open = next)}>
	<Popover.Trigger>Details</Popover.Trigger>
	<Popover.Content nonModal aria-label="Panel">
		<button type="button" onclick={() => (open = false)}>Close</button>
	</Popover.Content>
</Popover.Root>

<Input aria-label="Name" value={user.name} />
<button type="button" onclick={() => (user = { ...user, role: 'Admin' })}>Change the role</button>
<button type="button" onclick={() => (user = { ...user, name: 'Eva' })}>Change the name</button>
