<script lang="ts">
	import { Link } from '@human-kit/ui';

	let count = $state(0);
</script>

<div class="flex flex-col items-center gap-3 text-sm text-neutral-900 dark:text-white">
	<Link.Root
		onclick={() => count++}
		class="cursor-pointer underline transition-[color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:data-[focus-visible=true]:outline-white"
	>
		Open the order
	</Link.Root>
	<span class="text-neutral-500 tabular-nums dark:text-neutral-400">Opened {count} times</span>
</div>
