<script lang="ts">
	import { Switch } from '@human-kit/ui';

	let checked = $state(true);
	// Controlled: passing `checked` makes the primitive controlled, so it reports
	// changes through onCheckedChange rather than writing back. A bare `bind:checked`
	// with a defined initial value looks two-way but freezes — the component treats
	// the initial value as "controlled" and never self-updates.
</script>

<div class="flex items-center gap-2">
	<Switch.Root
		id="notifications"
		{checked}
		onCheckedChange={(next) => (checked = next)}
		class="touch-target group inline-flex h-4.5 w-7.5 shrink-0 cursor-pointer items-center border border-neutral-500 bg-neutral-500 p-0.5 outline-none transition-[color,background-color,border-color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[disabled=true]:opacity-50 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-500 dark:bg-neutral-500 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
	>
		<Switch.Thumb
			class="block size-3 bg-white transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[checked=true]:translate-x-3 group-data-[focus-visible=true]:duration-0 motion-reduce:transition-none dark:group-data-[checked=true]:bg-neutral-900"
		/>
	</Switch.Root>
	<label
		for="notifications"
		class="cursor-pointer text-sm text-neutral-900 select-none dark:text-white"
	>
		Enable notifications
	</label>
</div>
