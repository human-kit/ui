<script lang="ts">
	import { Meter, type MeterContext } from '@human-kit/ui';

	let meter = $state<MeterContext>();
</script>

<Meter.Root
	bind:context={meter}
	value={68}
	low={35}
	high={75}
	format={{ style: 'unit', unit: 'celsius' }}
	class="relative flex w-40 flex-col items-center"
>
	<svg viewBox="0 0 100 54" class="w-full" fill="none" stroke-width="8" aria-hidden="true">
		<path d="M6 50a44 44 0 0 1 88 0" class="stroke-neutral-200 dark:stroke-neutral-800" />
		<path
			d="M6 50a44 44 0 0 1 88 0"
			pathLength="100"
			stroke-dasharray="{meter?.percent ?? 0} 100"
			class="stroke-neutral-900 dark:stroke-white"
		/>
	</svg>
	<Meter.Value
		class="absolute top-10 text-xl font-medium tabular-nums text-neutral-900 dark:text-white"
	/>
	<Meter.Label class="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Processor</Meter.Label>
</Meter.Root>
