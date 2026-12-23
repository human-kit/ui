<script lang="ts">
	import { tick } from 'svelte';
	import { Stepper } from '@human-kit/ui';

	const steps = [
		{ value: 'account', title: 'Account' },
		{ value: 'team', title: 'Team' },
		{ value: 'review', title: 'Review' }
	];
	let email = $state('');
	let team = $state('');
	let created = $state(false);
	let emailField = $state<HTMLInputElement>();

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
		created = false;
		email = team = '';
		errors = {};
		await tick();
		emailField?.focus();
	}

	const field =
		'h-8 w-full border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-neutral-900 aria-invalid:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white dark:aria-invalid:border-red-400';
	const label = 'grid gap-1.5 text-sm font-medium text-neutral-900 dark:text-white';
	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none transition-opacity duration-100 active:opacity-70 data-[pressed=true]:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 disabled:opacity-40 dark:focus-visible:outline-white';
</script>

<form
	class="w-full max-w-md"
	onsubmit={(event) => {
		event.preventDefault();
		created = true;
	}}
	oninvalidcapture={showError}
	oninput={clearError}
>
	{#snippet error(name: string)}
		<p id="{name}-error" class="mt-1.5 text-xs text-red-600 empty:hidden dark:text-red-400">
			{errors[name]}
		</p>
	{/snippet}

	<Stepper.Root>
		{#snippet children({ reset })}
			<Stepper.List class="m-0 flex list-none items-center gap-3 p-0">
				{#each steps as { value, title } (value)}
					<Stepper.Item {value} class="mt-0 flex items-center gap-3 not-last:grow">
						<Stepper.Trigger
							class="group relative flex items-center gap-2 text-sm text-neutral-500 data-[pressed=true]:opacity-70 outline-none pointer-coarse:after:absolute pointer-coarse:after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 focus-visible:outline-solid data-[state=current]:font-medium data-[state=current]:text-neutral-900 dark:text-neutral-400 dark:focus-visible:outline-white dark:data-[state=current]:text-white"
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

			{#if created}
				<!-- The buttons went away: the focus goes to the result, and a screen reader reads it. -->
				<div
					class="step-panel flex min-h-40 pointer-coarse:min-h-42 flex-col items-start pt-6 text-sm outline-none"
					tabindex="-1"
					{@attach (node) => node.focus()}
				>
					<p class="mt-0 font-medium text-neutral-900 dark:text-white">Workspace created</p>
					<p class="mt-1 text-neutral-500 dark:text-neutral-400">
						{team} is ready. We sent a link to {email}.
					</p>
					<button
						type="button"
						onclick={() => startAgain(reset)}
						class="{button} mt-auto self-end border border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white"
					>
						Start again
					</button>
				</div>
			{:else}
				<div class="min-h-32 py-6">
					<Stepper.Content value="account" class="step-panel outline-none">
						<label class={label}>
							Email
							<input
								class={field}
								type="email"
								autocomplete="email"
								bind:this={emailField}
								name="email"
								required
								aria-invalid={errors.email ? 'true' : undefined}
								aria-describedby="email-error"
								bind:value={email}
							/>
						</label>
						{@render error('email')}
					</Stepper.Content>
					<Stepper.Content value="team" class="step-panel outline-none">
						<label class={label}>
							Name of the team
							<input
								class={field}
								name="team"
								required
								aria-invalid={errors.team ? 'true' : undefined}
								aria-describedby="team-error"
								bind:value={team}
							/>
						</label>
						{@render error('team')}
					</Stepper.Content>
					<Stepper.Content value="review" class="step-panel outline-none">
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
						class="{button} border border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white"
					/>
					<Stepper.Next
						class="{button} bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
					/>
				</div>
			{/if}
		{/snippet}
	</Stepper.Root>
</form>

<style>
	:global(.step-panel[data-entering]) {
		animation: step-in 180ms cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.step-panel[data-direction='next']) {
		--step-from: 12px;
	}
	:global(.step-panel[data-direction='previous']) {
		--step-from: -12px;
	}
	:global([dir='rtl'] .step-panel[data-direction='next']) {
		--step-from: -12px;
	}
	:global([dir='rtl'] .step-panel[data-direction='previous']) {
		--step-from: 12px;
	}
	@keyframes -global-step-in {
		from {
			opacity: 0;
			translate: var(--step-from) 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.step-panel[data-entering]) {
			animation: none;
		}
	}
</style>
