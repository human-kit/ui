<script lang="ts">
	import { Meter } from '@human-kit/ui';

	const disks = [
		{ name: 'Documents', used: 212 },
		{ name: 'Photos', used: 405 },
		{ name: 'Backups', used: 489 }
	];
	const words = { optimum: 'enough space', suboptimum: 'little space', critical: 'almost full' };
</script>

<div class="flex w-72 flex-col gap-6">
	{#each disks as disk (disk.name)}
		<Meter.Root
			value={disk.used}
			max={512}
			low={384}
			high={461}
			optimum={0}
			format={{ style: 'unit', unit: 'gigabyte' }}
			getValueText={(text, _, status) => `${text} of 512 GB, ${words[status!]}`}
			class="grid grid-cols-[1fr_auto] gap-y-2 text-sm"
		>
			<Meter.Label class="text-neutral-900 dark:text-white">{disk.name}</Meter.Label>
			<Meter.Value class="tabular-nums text-neutral-500 dark:text-neutral-400">
				{#snippet children({ formattedValue, status })}
					{formattedValue}, {words[status!]}
				{/snippet}
			</Meter.Value>
			<Meter.Track class="col-span-2 h-2 bg-neutral-200 dark:bg-neutral-800">
				<Meter.Indicator
					class="transition-[width] duration-300 data-[status=critical]:bg-red-600 data-[status=optimum]:bg-emerald-600 data-[status=suboptimum]:bg-amber-500 motion-reduce:transition-none dark:data-[status=critical]:bg-red-500 dark:data-[status=optimum]:bg-emerald-500 dark:data-[status=suboptimum]:bg-amber-400 forced-colors:bg-[Highlight]!"
				/>
			</Meter.Track>
		</Meter.Root>
	{/each}
</div>
