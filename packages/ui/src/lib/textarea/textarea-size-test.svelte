<script lang="ts">
	import TextArea from './index.js';

	type Props = { autoResize?: boolean; style?: string; value?: string; spaceAbove?: number };
	let { autoResize, style, value = $bindable(''), spaceAbove = 0 }: Props = $props();
</script>

<div style="height:{spaceAbove}px"></div>
<TextArea bind:value aria-label="Message" {autoResize} {style} />
