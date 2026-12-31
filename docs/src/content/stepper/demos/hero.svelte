<script lang="ts">
	import { tick } from 'svelte';
	import { Button, Input, Label, Stepper } from '@human-kit/ui';

	const steps = [
		{ value: 'account', title: 'Account' },
		{ value: 'team', title: 'Team' },
		{ value: 'review', title: 'Review' }
	];
	let email = $state('');
	let team = $state('');
	let emailField = $state<HTMLInputElement | null>(null);

	// The message goes under its field, in place of the bubble of the browser.
	let errors = $state<Record<string, string>>({});
	function showError(event: Event) {
		event.preventDefault();
		const { name, validationMessage } = event.target as HTMLInputElement;
		errors[name] = validationMessage;
	}
	function clearError(event: Event) {
		delete errors[(event.target as HTMLInputElement).name];
	}

	async function startAgain(reset: () => void) {
		reset();
		email = team = '';
		errors = {};
		await tick();
		emailField?.focus();
	}

	const field =
		'h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-2 text-sm pointer-coarse:text-[16px] text-neutral-900 outline-none transition-colors duration-100 placeholder:text-neutral-500 data-[focused=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:data-[focused=true]:border-white dark:data-[invalid=true]:border-red-400';
	const label = 'mb-1.5 block text-sm font-medium text-neutral-900 dark:text-white';
	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none transition-colors duration-100 data-pressed:duration-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 disabled:opacity-40 dark:focus-visible:outline-white';
	// A panel comes in from the side of the move.
	const panel =
		'outline-none transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:transition-none ' +
		'motion-safe:data-starting-style:data-[direction=next]:translate-x-3 motion-safe:data-starting-style:data-[direction=previous]:-translate-x-3 ' +
		'rtl:motion-safe:data-starting-style:data-[direction=next]:-translate-x-3 rtl:motion-safe:data-starting-style:data-[direction=previous]:translate-x-3';
</script>

<form
	class="w-full max-w-md"
	onsubmit={(event) => event.preventDefault()}
	oninvalidcapture={showError}
	oninput={clearError}
>
	{#snippet error(name: string)}
		<p id="{name}-error" class="mt-1.5 text-xs text-red-600 empty:hidden dark:text-red-400">
			{errors[name]}
		</p>
	{/snippet}

	<Stepper.Root>
		{#snippet children({ isComplete, reset })}
			<Stepper.List class="flex items-center gap-3">
				{#each steps as { value, title } (value)}
					<Stepper.Item {value} class="flex items-center gap-3 not-last:grow">
						<Stepper.Trigger
							class="group relative flex items-center gap-2 text-sm text-neutral-500 outline-none transition-opacity duration-100 data-pressed:opacity-60 data-pressed:duration-0 pointer-coarse:after:absolute pointer-coarse:after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 focus-visible:outline-solid data-[state=current]:font-medium data-[state=current]:text-neutral-900 dark:text-neutral-400 dark:focus-visible:outline-white dark:data-[state=current]:text-white"
						>
							<Stepper.Indicator
								class="grid size-6 shrink-0 place-items-center border border-neutral-300 text-xs tabular-nums transition-colors data-[state=completed]:border-neutral-900 data-[state=completed]:bg-neutral-900 data-[state=completed]:text-white data-[state=current]:border-neutral-900 dark:border-neutral-700 dark:data-[state=completed]:border-white dark:data-[state=completed]:bg-white dark:data-[state=completed]:text-neutral-900 dark:data-[state=current]:border-white"
							/>
							<!-- On a phone only the current step has its title, so the three steps and the two lines
						     between them fit in 340px. The other titles stay for a screen reader. -->
							<Stepper.Title class="max-sm:group-not-data-[state=current]:sr-only"
								>{title}</Stepper.Title
							>
						</Stepper.Trigger>
						<Stepper.Separator
							class="h-px min-w-4 flex-1 bg-neutral-300 transition-colors data-[state=completed]:bg-neutral-900 in-[li:last-child]:hidden dark:bg-neutral-700 dark:data-[state=completed]:bg-white"
						/>
					</Stepper.Item>
				{/each}
			</Stepper.List>

			{#if isComplete}
				<!-- The buttons went away: the focus goes to the result, and a screen reader reads it. -->
				<div
					class="flex min-h-40 pointer-coarse:min-h-46 flex-col items-start pt-6 text-sm outline-none"
					tabindex="-1"
					{@attach (node) => node.focus()}
				>
					<p class="font-medium text-neutral-900 dark:text-white">Workspace created</p>
					<p class="mt-1 text-neutral-500 dark:text-neutral-400">
						{team} is ready. We sent a link to {email}.
					</p>
					<Button.Root
						onclick={() => startAgain(reset)}
						class="{button} mt-auto self-end border border-neutral-300 text-neutral-900 hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
					>
						Start again
					</Button.Root>
				</div>
			{:else}
				<div class="min-h-32 py-6 pointer-coarse:min-h-36">
					<Stepper.Content value="account" class={panel}>
						<Label for="stepper-email" class={label}>Email</Label>
						<Input
							id="stepper-email"
							class={field}
							type="email"
							autocomplete="email"
							bind:element={emailField}
							name="email"
							required
							invalid={Boolean(errors.email)}
							aria-describedby="email-error"
							bind:value={email}
						/>
						{@render error('email')}
					</Stepper.Content>
					<Stepper.Content value="team" class={panel}>
						<Label for="stepper-team" class={label}>Name of the team</Label>
						<Input
							id="stepper-team"
							class={field}
							name="team"
							required
							invalid={Boolean(errors.team)}
							aria-describedby="team-error"
							bind:value={team}
						/>
						{@render error('team')}
					</Stepper.Content>
					<Stepper.Content value="review" class={panel}>
						<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
							<dt class="text-neutral-500 dark:text-neutral-400">Email</dt>
							<dd class="truncate text-neutral-900 dark:text-white">{email}</dd>
							<dt class="text-neutral-500 dark:text-neutral-400">Team</dt>
							<dd class="truncate text-neutral-900 dark:text-white">{team}</dd>
						</dl>
					</Stepper.Content>
				</div>

				<div class="flex justify-end gap-2">
					<Stepper.Previous
						class="{button} border border-neutral-300 text-neutral-900 hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
					/>
					<Stepper.Next
						class="{button} bg-neutral-900 text-white hover:bg-neutral-700 data-pressed:bg-neutral-600 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300"
					/>
				</div>
			{/if}
		{/snippet}
	</Stepper.Root>
</form>
