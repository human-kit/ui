<script lang="ts">
	import { tick } from 'svelte';
	import { Button, Field, Form, Input } from '@human-kit/ui';

	let nextId = 2;
	let guests = $state([{ id: 0 }, { id: 1 }]);
	let result = $state('');
	let form = $state<HTMLFormElement | null>(null);
	let addButton = $state<HTMLButtonElement | null>(null);

	// The button with the focus goes away with its row. The next one takes the focus, or the button
	// that adds a guest. If not, the focus goes to the page, and the keyboard starts from the top.
	async function remove(index: number) {
		guests = guests.filter((_, other) => other !== index);
		await tick();
		const buttons = form?.querySelectorAll<HTMLButtonElement>('[data-remove]');
		(buttons?.[index] ?? addButton)?.focus();
	}

	const inputClass =
		'h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-3 text-base text-neutral-900 outline-none placeholder:text-neutral-500 data-[invalid=true]:border-red-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:data-[invalid=true]:border-red-400 dark:data-[focus-visible=true]:outline-white';
	const baseClass =
		'h-8 pointer-coarse:h-10 shrink-0 border text-sm outline-none data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:data-[focus-visible=true]:outline-white';
	const buttonClass = `${baseClass} px-3 border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white`;
	const quietClass = `${baseClass} border-transparent text-neutral-600 underline underline-offset-4 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white`;
	const submitClass = `${baseClass} px-3 border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900`;
</script>

<Form.Root
	bind:element={form}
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
					data-remove
					aria-label="Remove guest {index + 1}"
					class={buttonClass}
					onclick={() => remove(index)}
				>
					Remove
				</Button.Root>
			</div>
			<Field.Error class="text-sm text-red-600 dark:text-red-400" />
		</Field.Root>
	{/each}
	<div class="flex justify-between gap-2">
		<Button.Root
			bind:element={addButton}
			type="button"
			class={quietClass}
			onclick={() => (guests = [...guests, { id: nextId++ }])}
		>
			Add a guest
		</Button.Root>
		<Button.Root type="submit" class={submitClass}>Invite</Button.Root>
	</div>
	<output class="text-xs break-words text-neutral-500 dark:text-neutral-400">{result}</output>
</Form.Root>
