<script lang="ts">
	import { Input, Stepper, type StepperValidate } from '@human-kit/ui';

	const taken = ['admin', 'ada', 'team'];
	let address = $state('ada');
	let nameError = $state('');

	// In an application, this is a request: `fetch(url, { signal })`.
	const checkAddress: StepperValidate = async ({ signal }) => {
		await new Promise((resolve) => setTimeout(resolve, 900));
		if (signal.aborted) return false;
		return !taken.includes(address) || `“${address}” is already in use`;
	};

	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none transition-colors duration-100 data-pressed:duration-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 disabled:opacity-40 dark:focus-visible:outline-white';
</script>

<!-- With a form, `Enter` in a field and the action key of a phone keyboard go to the next step. -->
<form class="w-full max-w-sm" onsubmit={(event) => event.preventDefault()}>
	<Stepper.Root focusTarget="field">
		{#snippet children({ index, count, error, isPending, isComplete })}
			<div class="flex items-baseline justify-between text-sm">
				<Stepper.List>
					<Stepper.Item
						value="address"
						validate={checkAddress}
						class="not-aria-[current=step]:hidden"
					>
						<Stepper.Title class="font-medium text-neutral-900 dark:text-white">
							Choose an address
						</Stepper.Title>
					</Stepper.Item>
					<Stepper.Item value="profile" class="not-aria-[current=step]:hidden">
						<Stepper.Title class="font-medium text-neutral-900 dark:text-white">
							Your profile
						</Stepper.Title>
					</Stepper.Item>
				</Stepper.List>
				<span class="text-neutral-500 tabular-nums dark:text-neutral-400">
					{index + 1} of {count}
				</span>
			</div>
			<div class="mt-2 h-1 bg-neutral-200 dark:bg-neutral-800">
				<div
					class="h-full bg-neutral-900 transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-white"
					style:width="{((index + 1) / count) * 100}%"
				></div>
			</div>

			<div class="min-h-24 py-5">
				<Stepper.Content value="address" class="outline-none">
					<div
						dir="ltr"
						class="flex h-8 pointer-coarse:h-10 items-center border border-neutral-300 bg-white text-sm pointer-coarse:text-[16px] transition-colors duration-100 focus-within:border-neutral-900 has-aria-invalid:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-white dark:has-aria-invalid:border-red-400"
					>
						<span class="ps-2 text-neutral-500 dark:text-neutral-400">example.com/</span>
						<Input
							aria-label="Address"
							autocapitalize="none"
							autocomplete="off"
							spellcheck="false"
							enterkeyhint="next"
							aria-describedby="address-help"
							invalid={Boolean(error)}
							required
							bind:value={address}
							class="h-full min-w-0 flex-1 bg-transparent pe-2 text-neutral-900 outline-none dark:text-white"
						/>
					</div>
					<p
						id="address-help"
						class="mt-1.5 text-xs text-neutral-500 data-[invalid=true]:text-red-600 dark:text-neutral-400 dark:data-[invalid=true]:text-red-400"
						data-invalid={error !== null}
					>
						{error ?? 'Try “ada”, and then a different one.'}
					</p>
				</Stepper.Content>
				<Stepper.Content value="profile" class="outline-none">
					<Input
						aria-label="Your name"
						autocomplete="name"
						enterkeyhint="done"
						placeholder="Your name"
						required
						invalid={Boolean(nameError)}
						aria-describedby="name-error"
						oninvalid={(event) => {
							event.preventDefault();
							nameError = event.currentTarget.validationMessage;
						}}
						oninput={() => (nameError = '')}
						class="h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-2 text-sm pointer-coarse:text-[16px] text-neutral-900 outline-none transition-colors duration-100 placeholder:text-neutral-500 data-[focused=true]:border-neutral-900 data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:data-[focused=true]:border-white dark:data-[invalid=true]:border-red-400"
					/>
					<p id="name-error" class="mt-1.5 min-h-4 text-xs text-red-600 dark:text-red-400">
						{nameError}
					</p>
				</Stepper.Content>
			</div>

			<div class="flex items-center justify-end gap-2">
				<p role="status" class="me-auto text-sm text-neutral-500 dark:text-neutral-400">
					{isComplete ? 'Profile saved' : ''}
				</p>
				<Stepper.Previous
					class="{button} border border-neutral-300 text-neutral-900 hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
				/>
				<Stepper.Next
					class="{button} min-w-24 bg-neutral-900 text-white hover:bg-neutral-700 data-pressed:bg-neutral-600 data-[pending=true]:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300"
				>
					{#snippet children({ isLast })}
						{isPending ? 'Checking…' : isLast ? 'Finish' : 'Next'}
					{/snippet}
				</Stepper.Next>
			</div>
		{/snippet}
	</Stepper.Root>
</form>
