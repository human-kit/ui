<script lang="ts">
	import StarIcon from '@lucide/svelte/icons/star';
	import { Rating } from '@human-kit/ui';

	let value = $state(3.5);
</script>

<Rating.Root
	bind:value
	precision={0.5}
	aria-label="Quality"
	class="flex flex-col items-start gap-2 rounded-md outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-4 data-[focus-visible=true]:outline-neutral-900 dark:data-[focus-visible=true]:outline-white"
>
	<!-- The room above the row is for the stars that grow. -->
	<div class="flex gap-1.5 pt-3">
		{#each { length: 5 } as _, index (index)}
			<Rating.Item class="group cursor-pointer">
				<!-- Dock-style: while the finger or the mouse holds the rating, the star under it grows the
				most and its neighbors less. The scale is on an inner element, thus the item keeps its
				size for the pointer. The stars grow up from their base, above the finger. The scale always
				eases, thus a hold grows the stars smoothly. A tap does not grow them. At 1.35 and this gap no two stars touch. -->
				<span
					class="relative block origin-bottom transition-[scale] duration-100 ease-out group-data-[dragging=true]:duration-150 motion-reduce:transition-none"
					style="scale: calc(1 + var(--rating-item-proximity, 0) * 0.35)"
				>
					<StarIcon class="size-7 text-neutral-300 dark:text-neutral-700" />
					<span
						class="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
						style="width: calc(var(--rating-item-fill) * 100%)"
					>
						<StarIcon class="size-7 fill-amber-400 text-amber-400" />
					</span>
				</span>
			</Rating.Item>
		{/each}
	</div>
	<Rating.Output class="text-sm text-neutral-600 tabular-nums dark:text-neutral-400" />
</Rating.Root>
