<script lang="ts">
	import { Clock, LocaleProvider } from '@human-kit/ui';

	let value = $state<string | null>('14:45');
</script>

<div class="flex flex-col items-center gap-3">
	<LocaleProvider locale="en-US">
		<Clock.Root
			bind:value
			hourCycle={12}
			aria-label="Time"
			class="flex gap-2 border border-neutral-200 bg-white p-2 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			{#snippet column(col)}
				<Clock.WheelColumn
					type={col.type}
					class="z-20 h-44 w-16 [scrollbar-width:none] rounded-none"
				>
					{#snippet children(option, selected)}
						<Clock.WheelItem
							type={col.type}
							{option}
							{selected}
							class="relative z-30 flex min-h-8 items-center justify-center px-2 text-sm opacity-50 transition-opacity duration-100 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-30 data-[selected=true]:font-medium data-[selected=true]:text-neutral-900 data-[selected=true]:opacity-100 dark:data-[selected=true]:text-white"
						/>
					{/snippet}
				</Clock.WheelColumn>
			{/snippet}
			<Clock.Axis
				class="z-10 h-8 bg-neutral-100 ring-1 ring-neutral-300 ring-inset dark:bg-neutral-800 dark:ring-neutral-600"
			/>
		</Clock.Root>
	</LocaleProvider>

	<p class="text-sm text-neutral-500 dark:text-neutral-400">
		Emitted value stays 24-hour: {value ?? 'null'}
	</p>
</div>
