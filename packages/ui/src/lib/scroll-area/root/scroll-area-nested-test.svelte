<script lang="ts">
	import { ScrollArea } from '../index.js';

	let { innerHeight = 300 }: { innerHeight?: number } = $props();
</script>

<ScrollArea.Root data-testid="outer" visibility="auto" style="width: 200px">
	<ScrollArea.Viewport data-testid="outer-viewport" aria-label="Outer" style="height: 150px">
		<ScrollArea.Root data-testid="inner" visibility="auto">
			<ScrollArea.Viewport data-testid="inner-viewport" aria-label="Inner" style="height: 100px">
				<div style="height: {innerHeight}px">Inner</div>
			</ScrollArea.Viewport>
			<ScrollArea.Scrollbar data-testid="inner-bar" style="width: 8px">
				<ScrollArea.Thumb />
			</ScrollArea.Scrollbar>
		</ScrollArea.Root>
		<div style="height: 400px">Outer</div>
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar data-testid="outer-bar" style="width: 8px">
		<ScrollArea.Thumb />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
