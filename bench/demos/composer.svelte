<script>
	import { Composer } from '@human-kit/ui/composer';

	let { tick = 0 } = $props();
</script>

<Composer.Root placeholder="Write a message {tick}" submitOn="enter" maxLength={500}>
	<Composer.Toolbar aria-label="Format">
		<Composer.Toggle mark="bold">Bold</Composer.Toggle>
		<Composer.Toggle mark="italic">Italic</Composer.Toggle>
		<Composer.Toggle node="bulletList">List</Composer.Toggle>
	</Composer.Toolbar>
	<Composer.Content aria-label="Message" />
</Composer.Root>
