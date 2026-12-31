<script lang="ts">
	import { ColorPicker } from '@human-kit/ui';

	let value = $state('#7c3aed');

	const field =
		'w-full min-w-0 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm pointer-coarse:text-[16px] text-neutral-900' +
		' outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900' +
		' dark:text-white dark:focus:border-white';
</script>

<!-- The three channels share a row and the swatch goes with the hex field in the row below it,
     so the picker fits a phone as well as a wide screen. -->
<ColorPicker.Root bind:value class="flex w-full max-w-xs flex-col gap-3">
	<ColorPicker.Label class="text-sm font-medium text-neutral-900 dark:text-white">
		Exact color
	</ColorPicker.Label>

	<div class="grid grid-cols-3 gap-2">
		<label class="flex flex-col gap-1 text-xs text-neutral-600 dark:text-neutral-400">
			Red
			<ColorPicker.ChannelField channel="red" class={field} />
		</label>
		<label class="flex flex-col gap-1 text-xs text-neutral-600 dark:text-neutral-400">
			Green
			<ColorPicker.ChannelField channel="green" class={field} />
		</label>
		<label class="flex flex-col gap-1 text-xs text-neutral-600 dark:text-neutral-400">
			Blue
			<ColorPicker.ChannelField channel="blue" class={field} />
		</label>
	</div>

	<div class="flex items-end gap-2">
		<ColorPicker.Preview
			class="size-9 shrink-0 rounded-md border border-neutral-200 dark:border-neutral-700"
			style="background: var(--color-picker-swatch-color);"
		/>
		<label
			class="flex min-w-0 flex-1 flex-col gap-1 text-xs text-neutral-600 dark:text-neutral-400"
		>
			Hex
			<ColorPicker.HexField class="{field} font-mono" />
		</label>
	</div>
</ColorPicker.Root>
