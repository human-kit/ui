<script lang="ts">
	import { Field, Input } from '@human-kit/ui';

	let username = $state('ada lovelace');
	const error = $derived(/\s/.test(username) ? 'Remove the spaces.' : null);
</script>

<Field.Root {error} class="flex w-full max-w-xs flex-col gap-1.5">
	<Field.Label class="text-sm font-medium text-neutral-900 dark:text-white">Username</Field.Label>
	<Input
		bind:value={username}
		autocomplete="username"
		autocapitalize="none"
		class="h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-3 text-base text-neutral-900 outline-none placeholder:text-neutral-500 data-[invalid=true]:border-red-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:data-[invalid=true]:border-red-400 dark:data-[focus-visible=true]:outline-white"
	/>
	<Field.Description class="text-sm text-neutral-500 dark:text-neutral-400">
		Other people see this name.
	</Field.Description>
	<Field.Error class="text-sm text-red-600 dark:text-red-400" />
</Field.Root>
