<script lang="ts">
	import { Shimmer } from '@human-kit/ui';

	let working = $state(true);
</script>

<div class="flex w-64 flex-col items-start gap-3">
	<Shimmer.Root
		active={working}
		duration={1500}
		class="shimmer-cycle text-sm [--shimmer-base:var(--color-neutral-400)] [--shimmer-shine:var(--color-neutral-900)] dark:[--shimmer-base:var(--color-neutral-500)] dark:[--shimmer-shine:var(--color-white)]"
	>
		<Shimmer.Status labels={['Searching the web', 'Reading 4 pages', 'Writing the answer']} />
	</Shimmer.Root>

	<button
		type="button"
		onclick={() => (working = !working)}
		class="border border-neutral-300 px-3 py-1 text-sm text-neutral-900 hover:bg-neutral-100 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800"
	>
		{working ? 'Stop' : 'Start again'}
	</button>
</div>

<style>
	:global(.shimmer-cycle [data-shimmer-status]) {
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

	:global(.shimmer-cycle [data-shimmer-status]:not([data-settled])) {
		animation: sweep var(--shimmer-duration) linear infinite;
	}

	:global(.shimmer-cycle [data-shimmer-status][data-settled]) {
		background: none;
		color: var(--shimmer-shine);
	}

	@keyframes sweep {
		to {
			background-position: 0 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.shimmer-cycle [data-shimmer-status]) {
			animation: none;
		}
	}
</style>
