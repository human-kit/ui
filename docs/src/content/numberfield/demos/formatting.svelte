<script lang="ts">
	import MinusIcon from '@lucide/svelte/icons/minus';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { LocaleProvider, NumberField } from '@human-kit/ui';

	let amount = $state<number | null>(1234.5);

	const groupClass =
		'inline-flex h-8 pointer-coarse:h-10 items-stretch overflow-hidden border border-neutral-300 bg-white transition-colors duration-100 data-[focus-within=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:data-[focus-within=true]:border-white';
	const inputClass =
		'w-28 border-0 bg-transparent px-2 text-center text-sm pointer-coarse:text-[16px] tabular-nums text-neutral-900 outline-none data-[disabled=true]:opacity-50 dark:text-white';
	const buttonClass =
		'flex w-8 items-center justify-center border-neutral-300 text-neutral-600 outline-none transition-colors duration-100 data-[pressed=true]:duration-0 data-[hovered=true]:bg-neutral-100 data-[pressed=true]:bg-neutral-200 data-[disabled=true]:opacity-40 dark:border-neutral-700 dark:text-neutral-300 dark:data-[hovered=true]:bg-neutral-800 dark:data-[pressed=true]:bg-neutral-700';
</script>

<div class="flex flex-col items-center gap-3">
	<LocaleProvider locale="en-US">
		<NumberField.Root
			bind:value={amount}
			min={0}
			step={0.01}
			formatOptions={{ style: 'currency', currency: 'USD' }}
			class="space-y-2"
		>
			<NumberField.Group class={groupClass}>
				<NumberField.Decrement class={`${buttonClass} border-r`}
					><MinusIcon class="size-3.5" /></NumberField.Decrement
				>
				<NumberField.Input aria-label="Amount" class={inputClass} />
				<NumberField.Increment class={`${buttonClass} border-l`}
					><PlusIcon class="size-3.5" /></NumberField.Increment
				>
			</NumberField.Group>
		</NumberField.Root>
	</LocaleProvider>
</div>
