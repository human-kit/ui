<script lang="ts">
	import { Shimmer } from '@human-kit/ui';
</script>

<Shimmer.Root
	class="shimmer-layered text-sm text-neutral-500 [--shimmer-shine:var(--color-neutral-900)] dark:text-neutral-400 dark:[--shimmer-shine:var(--color-white)]"
>
	<Shimmer.Text>Reading the files</Shimmer.Text>
</Shimmer.Root>

<style>
	/* The text stays as it is, and a copy of it in a pseudo-element takes the sweep. */
	:global(.shimmer-layered [data-shimmer-text]) {
		position: relative;
	}

	:global(.shimmer-layered [data-shimmer-text]:not([data-settled])::after) {
		/* The empty text after the slash keeps the copy away from the screen reader. */
		content: attr(data-text) / '';
		position: absolute;
		inset: 0;
		color: var(--shimmer-shine);
		mask: linear-gradient(90deg, transparent 40%, #000 50%, transparent 60%) 100% 0 / 300% 100%;
		animation: sweep var(--shimmer-duration) linear infinite;
	}

	@keyframes sweep {
		to {
			mask-position: 0 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.shimmer-layered [data-shimmer-text]::after) {
			display: none;
		}
	}
</style>
