<script lang="ts">
	import { Input } from '@human-kit/ui';

	let value = $state('');
</script>

<div class="flex w-full max-w-xs flex-col gap-2">
	<label for="email-input" class="text-sm text-neutral-900 dark:text-white">Email</label>
	<Input
		id="email-input"
		type="email"
		placeholder="name@example.com"
		bind:value
		class="h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-2 text-sm pointer-coarse:text-[16px] text-neutral-900 outline-none transition-colors duration-100 placeholder:text-neutral-500 data-[focused=true]:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:data-[focused=true]:border-white"
	/>
</div>
