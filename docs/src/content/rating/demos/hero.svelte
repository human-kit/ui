<script lang="ts">
	import StarIcon from '@lucide/svelte/icons/star';
	import { Rating } from '@human-kit/ui';

	let value = $state(3);
</script>

<Rating.Root bind:value class="flex flex-col items-start gap-2">
	<div class="flex items-center gap-3 text-sm text-neutral-900 dark:text-white">
		<Rating.Label>Quality</Rating.Label>
		<Rating.Output class="text-neutral-600 tabular-nums dark:text-neutral-400" />
	</div>
	<!-- The room above the row is for the stars that grow. -->
	<div class="stars flex gap-1.5 pt-3">
		{#each { length: 5 } as _, index (index)}
			<Rating.Item
				class="group cursor-pointer rounded-sm outline-none data-[disabled=true]:cursor-default data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:data-[focus-visible=true]:outline-white"
			>
				<!-- Dock-style: while the finger or the mouse holds the rating, the star under it grows the
				most and its neighbors less. The scale is on an inner element, thus the item keeps its
				size for the pointer. The stars grow up from their base, above the finger. A tap does not
				grow them: the style below explains how. At 1.35 and this gap no two stars touch. -->
				<span class="star relative block">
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
</Rating.Root>

<style>
	/* A gate from 0 to 1 that multiplies the magnification. It opens 150ms after the press, thus
	   a tap ends before it opens and no star grows. Then the proximity drives the scale with no
	   transition, thus the stars follow a drag at once. */
	@property --rating-gate {
		syntax: '<number>';
		inherits: true;
		initial-value: 0;
	}

	.stars {
		--rating-gate: 0;
		transition: --rating-gate 100ms cubic-bezier(0.23, 1, 0.32, 1);
	}

	:global([data-rating-root][data-dragging]) .stars {
		--rating-gate: 1;
		transition: --rating-gate 150ms cubic-bezier(0.23, 1, 0.32, 1) 150ms;
	}

	.star {
		scale: calc(1 + var(--rating-item-proximity, 0) * 0.35 * var(--rating-gate));
		transform-origin: bottom;
		/* The release removes the proximity at once: this brings the star back smoothly. */
		transition: scale 100ms cubic-bezier(0.23, 1, 0.32, 1);
	}

	:global([data-rating-root][data-dragging]) .star {
		transition: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.star {
			scale: none;
		}
	}
</style>
