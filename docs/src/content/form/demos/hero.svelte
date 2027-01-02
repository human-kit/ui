<script lang="ts">
	import { Button, Field, Form, Input } from '@human-kit/ui';

	let done = $state(false);

	// A server that knows one address.
	async function signUp({ values }: { values: Record<string, unknown> }) {
		done = false;
		await new Promise((resolve) => setTimeout(resolve, 1200));
		if (values.email === 'ada@example.com') return { email: 'This address has an account.' };
		done = true;
	}

	const labelClass = 'text-sm font-medium text-neutral-900 dark:text-white';
	const descriptionClass = 'text-sm text-neutral-500 dark:text-neutral-400';
	const errorClass = 'text-sm text-red-600 dark:text-red-400';
	const inputClass =
		'h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-3 text-sm pointer-coarse:text-[16px] text-neutral-900 outline-none transition-colors duration-100 placeholder:text-neutral-500 focus-within:border-neutral-900 not-focus-within:data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:focus-within:border-white dark:not-focus-within:data-[invalid=true]:border-red-400';
</script>

<Form.Root validateOn="blur" onSubmit={signUp} class="flex w-full max-w-xs flex-col gap-5">
	{#snippet children(form)}
		<Field.Root name="email" required class="flex flex-col gap-1.5">
			<Field.Label class={labelClass}>Email</Field.Label>
			<Input type="email" autocomplete="off" placeholder="ada@example.com" class={inputClass} />
			<Field.Error class={errorClass} />
		</Field.Root>

		<Field.Root
			name="password"
			required
			validate={(value) => (/\d/.test(String(value)) ? null : 'Add one number or more.')}
			class="flex flex-col gap-1.5"
		>
			<Field.Label class={labelClass}>Password</Field.Label>
			<Input type="password" autocomplete="new-password" minlength={8} class={inputClass} />
			<Field.Description class={descriptionClass}>
				Eight characters or more, with a number.
			</Field.Description>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Form.Error class={errorClass} />
		<Button.Root
			type="submit"
			pending={form.submitting}
			class="h-8 pointer-coarse:h-10 border border-neutral-900 bg-neutral-900 px-4 text-sm text-white outline-none transition-colors duration-100 data-[pressed=true]:duration-0 data-[hovered=true]:bg-neutral-700 data-[pressed=true]:bg-neutral-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[pending=true]:opacity-60 dark:border-white dark:bg-white dark:text-neutral-900 dark:data-[hovered=true]:bg-neutral-200 dark:data-[pressed=true]:bg-neutral-300 dark:data-[focus-visible=true]:outline-white"
		>
			{form.submitting ? 'One moment…' : 'Create account'}
		</Button.Root>
		<p class={descriptionClass} aria-live="polite">{done ? 'The account is ready.' : ''}</p>
	{/snippet}
</Form.Root>
