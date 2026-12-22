<script lang="ts">
	import { Button, Field, Form, Input } from '@human-kit/ui';

	let nextId = 2;
	let guests = $state([{ id: 0 }, { id: 1 }]);
	let result = $state('');

	const inputClass =
		'h-10 w-full border border-neutral-300 bg-white px-3 text-base text-neutral-900 outline-none placeholder:text-neutral-400 data-[invalid=true]:border-red-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-500 dark:data-[invalid=true]:border-red-400 dark:data-[focus-visible=true]:outline-white';
	const buttonClass =
		'h-10 shrink-0 border border-neutral-300 px-3 text-sm text-neutral-900 outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:border-neutral-700 dark:text-white dark:data-[focus-visible=true]:outline-white';
</script>

<Form.Root
	onSubmit={({ values }) => void (result = JSON.stringify(values))}
	class="flex w-full max-w-sm flex-col gap-4"
>
	{#each guests as guest, index (guest.id)}
		<Field.Root name="guests[{index}].email" required class="flex flex-col gap-1.5">
			<Field.Label class="text-sm font-medium text-neutral-900 dark:text-white">
				Guest {index + 1}
			</Field.Label>
			<div class="flex gap-2">
				<Input type="email" autocomplete="off" class={inputClass} />
				<Button.Root
					type="button"
					aria-label="Remove guest {index + 1}"
					class={buttonClass}
					onclick={() => (guests = guests.filter((other) => other.id !== guest.id))}
				>
					Remove
				</Button.Root>
			</div>
			<Field.Error class="text-sm text-red-600 dark:text-red-400" />
		</Field.Root>
	{/each}
	<div class="flex gap-2">
		<Button.Root
			type="button"
			class={buttonClass}
			onclick={() => (guests = [...guests, { id: nextId++ }])}
		>
			Add a guest
		</Button.Root>
		<Button.Root type="submit" class={buttonClass}>Invite</Button.Root>
	</div>
	<output class="text-xs break-words text-neutral-500 dark:text-neutral-400">{result}</output>
</Form.Root>
