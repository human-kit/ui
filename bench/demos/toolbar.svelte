<script>
	import { Button } from '@human-kit/ui/button';
	import { Toolbar } from '@human-kit/ui/toolbar';

	let { tick = 0 } = $props();
</script>

<Toolbar.Root aria-label="Messages {tick}">
	<Button.Root>New</Button.Root>
	<Toolbar.Separator />
	<Toolbar.Group aria-label="Selected messages" disabled={tick % 2 === 1}>
		<Button.Root>Archive</Button.Root>
		<Button.Root>Delete</Button.Root>
	</Toolbar.Group>
</Toolbar.Root>
