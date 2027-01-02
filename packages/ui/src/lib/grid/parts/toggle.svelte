<!-- A switch of the library, with its name at its side. -->
<script lang="ts">
	import { Label } from '../../label/index.js';
	import * as Switch from '../../switch/index.parts.js';

	let {
		label,
		checked,
		disabled = false,
		onchange,
		class: className = ''
	}: {
		label: string;
		checked: boolean;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
		class?: string;
	} = $props();
</script>

<Label class="hkg-check {className}">
	<Switch.Root class="hkg-switch" {checked} controlledChecked {disabled} onCheckedChange={onchange}>
		<Switch.Thumb class="hkg-thumb" />
	</Switch.Root>
	{label}
</Label>
