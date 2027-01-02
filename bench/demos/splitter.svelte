<script>
	import { Separator } from '@human-kit/ui/separator';

	let { tick = 0 } = $props();
	const uid = $props.id();
	let size = $state(35);
	const value = $derived(size + (tick % 5));
</script>

<div style="display: flex; width: 400px; height: 60px">
	<div id="{uid}-pane" style="flex: 0 0 {value}%">Files</div>
	<Separator
		orientation="vertical"
		bind:value={() => value, (next) => (size = next - (tick % 5))}
		min={10}
		max={90}
		aria-label="Resize the file list"
		aria-controls="{uid}-pane"
		style="width: 6px"
	/>
	<div>Preview</div>
</div>
