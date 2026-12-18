<script lang="ts">
	import { Shimmer } from '@human-kit/ui';

	let thinking = $state(true);
</script>

<div class="flex w-64 flex-col items-start gap-3">
	<Shimmer.Root
		active={thinking}
		class="shimmer-hero text-sm [--shimmer-base:var(--color-neutral-400)] [--shimmer-shine:var(--color-neutral-900)] dark:[--shimmer-base:var(--color-neutral-500)] dark:[--shimmer-shine:var(--color-white)]"
	>
		<Shimmer.Text>{thinking ? 'Thinking' : 'Thought for'}</Shimmer.Text>
		<Shimmer.Elapsed class="tabular-nums" />
	</Shimmer.Root>

	<button
		type="button"
		onclick={() => (thinking = !thinking)}
		class="border border-neutral-300 px-3 py-1 text-sm text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800"
	>
		{thinking ? 'Stop' : 'Start again'}
	</button>
</div>

<style>
	/* The sweep: a band of light that moves over the text while the work runs. */
	:global(.shimmer-hero [data-shimmer-text]) {
		background: linear-gradient(
				90deg,
				var(--shimmer-base) 40%,
				var(--shimmer-shine) 50%,
				var(--shimmer-base) 60%
			)
			100% 0 / 300% 100%;
		background-clip: text;
		color: transparent;
	}

	:global(.shimmer-hero [data-shimmer-text]:not([data-settled])) {
		animation: sweep var(--shimmer-duration) linear infinite;
	}

	/* At rest, the text has the shine color. */
	:global(.shimmer-hero [data-shimmer-text][data-settled]) {
		background: none;
		color: var(--shimmer-shine);
	}

	:global(.shimmer-hero [data-shimmer-elapsed]) {
		color: var(--shimmer-base);
	}

	@keyframes sweep {
		to {
			background-position: 0 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.shimmer-hero [data-shimmer-text]) {
			animation: none;
		}
	}
</style>
