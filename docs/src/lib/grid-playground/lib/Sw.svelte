<script lang="ts">
	import { Switch } from '@human-kit/ui';

	let {
		label,
		checked,
		onchange
	}: { label: string; checked: boolean; onchange: (next: boolean) => void } = $props();
	const id = $props.id();
</script>

<div class="k-field">
	<Switch.Root {id} {checked} onCheckedChange={(next) => onchange(next)} class="k-switch">
		<Switch.Thumb class="k-thumb" />
	</Switch.Root>
	<label for={id} class="cursor-pointer select-none">{label}</label>
</div>
