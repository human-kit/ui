<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import { Checkbox } from '@human-kit/ui';

	let checked = $state(true);
	// Controlled: passing `checked` makes the primitive controlled, so it reports
	// changes through onCheckedChange rather than writing back. A bare `bind:checked`
	// with a defined initial value looks two-way but freezes — the component treats
	// the initial value as "controlled" and never self-updates.
</script>

<div class="flex items-center gap-2">
	<Checkbox.Root
		id="terms"
		{checked}
		onCheckedChange={(next) => (checked = next)}
		class="touch-target inline-flex size-4 shrink-0 items-center justify-center border border-neutral-500 bg-white text-white outline-none transition-[color,background-color,border-color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-500 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
	>
		<Checkbox.Indicator class="contents">
			<CheckIcon class="size-3" />
		</Checkbox.Indicator>
	</Checkbox.Root>
	<label for="terms" class="cursor-pointer text-sm text-neutral-900 select-none dark:text-white"
		>Accept terms and conditions</label
	>
</div>
