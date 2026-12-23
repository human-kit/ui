<script lang="ts">
	import { Stepper } from '@human-kit/ui';

	const steps = [
		{ value: 'account', title: 'Account' },
		{ value: 'team', title: 'Team' },
		{ value: 'review', title: 'Review' }
	];
	let email = $state('');
	let team = $state('');
	let created = $state(false);

	const field =
		'h-8 w-full border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white';
	const label = 'grid gap-1.5 text-sm font-medium text-neutral-900 dark:text-white';
	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 disabled:opacity-40 dark:focus-visible:outline-white';
</script>

<form
	class="w-full max-w-md"
	onsubmit={(event) => {
		event.preventDefault();
		created = true;
	}}
	onreset={() => (created = false)}
>
	<Stepper.Root>
		<Stepper.List class="m-0 flex list-none items-center gap-3 p-0">
			{#each steps as { value, title } (value)}
				<Stepper.Item {value} class="mt-0 flex items-center gap-3 not-last:grow">
					<Stepper.Trigger
						class="group relative flex items-center gap-2 text-sm text-neutral-500 outline-none pointer-coarse:after:absolute pointer-coarse:after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 focus-visible:outline-solid data-[state=current]:font-medium data-[state=current]:text-neutral-900 dark:text-neutral-400 dark:focus-visible:outline-white dark:data-[state=current]:text-white"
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

		<div class="min-h-28 py-6">
			<Stepper.Content value="account" class="step-panel outline-none">
				<label class={label}>
					Email
					<input
						class={field}
						type="email"
						name="email"
						autocomplete="email"
						required
						bind:value={email}
					/>
				</label>
			</Stepper.Content>
			<Stepper.Content value="team" class="step-panel outline-none">
				<label class={label}>
					Name of the team
					<input class={field} name="team" required bind:value={team} />
				</label>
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

		<div class="flex items-center justify-between gap-2">
			<p class="mt-0 text-sm text-neutral-500 dark:text-neutral-400" role="status">
				{created ? 'Workspace created' : ''}
			</p>
			<div class="flex gap-2">
				<Stepper.Previous
					class="{button} border border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white"
				/>
				<Stepper.Next
					class="{button} bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
				/>
			</div>
		</div>
	</Stepper.Root>
</form>

<style>
	:global(.step-panel[data-entering]) {
		animation: step-in 180ms cubic-bezier(0.2, 0, 0, 1);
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
