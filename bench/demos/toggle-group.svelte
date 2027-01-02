<script>
	import { Toggle } from '@human-kit/ui/toggle';
	import { ToggleGroup } from '@human-kit/ui/toggle-group';

	let { tick = 0 } = $props();
</script>

<ToggleGroup.Root
	defaultValue={['bold']}
	selectionMode="multiple"
	aria-label="Text style {tick}"
	disabled={tick % 2 === 1}
>
	<Toggle.Root value="bold" aria-label="Bold">B</Toggle.Root>
	<Toggle.Root value="italic" aria-label="Italic">I</Toggle.Root>
	<Toggle.Root value="underline" aria-label="Underline">U</Toggle.Root>
</ToggleGroup.Root>
