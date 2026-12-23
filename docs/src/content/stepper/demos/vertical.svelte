<script lang="ts">
	import { Button, Stepper } from '@human-kit/ui';

	const steps = [
		{
			value: 'install',
			title: 'Install the package',
			description: '2 minutes',
			text: 'Add the package to the dependencies of your project.'
		},
		{
			value: 'theme',
			title: 'Choose a theme',
			description: 'Optional',
			optional: true,
			text: 'Set the colors now, or do it later in the settings.'
		},
		{
			value: 'invite',
			title: 'Invite your team',
			description: '1 minute',
			text: 'Send an invitation to the people who work with you.'
		}
	];

	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none transition-colors duration-100 data-pressed:duration-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 dark:focus-visible:outline-white';
</script>

<Stepper.Root orientation="vertical" linear={false} class="w-full max-w-sm">
	{#snippet children({ isComplete, reset })}
		<Stepper.List>
			{#each steps as { value, title, description, optional, text } (value)}
				<Stepper.Item {value} {optional} class="relative pb-6 last:pb-0">
					<Stepper.Trigger
						class="group flex w-full items-start gap-3 text-start outline-none transition-opacity duration-100 data-pressed:opacity-60 data-pressed:duration-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900 focus-visible:outline-solid dark:focus-visible:outline-white"
					>
						<Stepper.Indicator
							class="grid size-6 shrink-0 place-items-center border border-neutral-300 bg-white text-xs text-neutral-500 tabular-nums transition-colors data-[state=completed]:border-neutral-900 data-[state=completed]:bg-neutral-900 data-[state=completed]:text-white data-[state=current]:border-neutral-900 data-[state=current]:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-400 dark:data-[state=completed]:border-white dark:data-[state=completed]:bg-white dark:data-[state=completed]:text-neutral-900 dark:data-[state=current]:border-white dark:data-[state=current]:text-white"
						/>
						<span class="grid gap-0.5 pt-0.5">
							<Stepper.Title
								class="text-sm font-medium text-neutral-500 transition-colors group-data-[state=completed]:text-neutral-900 group-data-[state=current]:text-neutral-900 dark:text-neutral-400 dark:group-data-[state=completed]:text-white dark:group-data-[state=current]:text-white"
							>
								{title}
							</Stepper.Title>
							<Stepper.Description class="text-xs text-neutral-500 dark:text-neutral-400">
								{description}
							</Stepper.Description>
						</span>
					</Stepper.Trigger>
					<Stepper.Separator
						class="absolute start-3 top-7 bottom-1 w-px bg-neutral-300 in-[li:last-child]:hidden dark:bg-neutral-700"
					/>
					<Stepper.Content {value} class="ps-9 pt-3 text-sm outline-none">
						<p class="text-neutral-600 dark:text-neutral-300">{text}</p>
						<div class="mt-3 flex gap-2">
							<Stepper.Next
								class="{button} bg-neutral-900 text-white hover:bg-neutral-700 data-pressed:bg-neutral-600 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300"
							/>
							<Stepper.Previous
								class="{button} text-neutral-600 hover:bg-neutral-100 data-pressed:bg-neutral-200 disabled:hidden dark:text-neutral-300 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
							/>
						</div>
					</Stepper.Content>
				</Stepper.Item>
			{/each}
		</Stepper.List>
		{#if isComplete}
			<p class="mt-6 flex items-center justify-between text-sm text-neutral-900 dark:text-white">
				All of the steps are complete.
				<Button.Root
					class="{button} border border-neutral-300 hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
					onclick={reset}
				>
					Start again
				</Button.Root>
			</p>
		{/if}
	{/snippet}
</Stepper.Root>
