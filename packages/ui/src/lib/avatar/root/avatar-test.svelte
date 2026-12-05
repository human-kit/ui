<script lang="ts">
	import { Avatar } from '../index.js';
	import type { AvatarStatus } from '../index.js';

	let {
		src = undefined,
		alt = 'Ada Lovelace',
		delay = 0,
		lazy = false,
		showImage = true,
		onStatusChange
	}: {
		src?: string | null;
		alt?: string;
		delay?: number;
		lazy?: boolean;
		showImage?: boolean;
		onStatusChange?: (status: AvatarStatus) => void;
	} = $props();

	let image = $state<HTMLImageElement | null>(null);
	let fallback = $state<HTMLSpanElement | null>(null);
</script>

{#if lazy}
	<div style="height: 300vh"></div>
{/if}
<Avatar.Root data-testid="root" class="avatar" {onStatusChange}>
	{#if showImage}
		<Avatar.Image
			{src}
			{alt}
			loading={lazy ? 'lazy' : 'eager'}
			data-testid="image"
			class="image"
			bind:element={image}
		/>
	{/if}
	<Avatar.Fallback {delay} data-testid="fallback" class="fallback" bind:element={fallback}>
		AL
	</Avatar.Fallback>
</Avatar.Root>
<span data-testid="image-tag">{image?.tagName ?? 'none'}</span>
<span data-testid="fallback-tag">{fallback?.tagName ?? 'none'}</span>
