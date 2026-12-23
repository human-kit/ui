<script lang="ts">
	import { Stepper, type StepperValidate } from '@human-kit/ui';

	const taken = ['admin', 'ada', 'team'];
	let address = $state('ada');

	// In an application, this is a request: `fetch(url, { signal })`.
	const checkAddress: StepperValidate = async ({ signal }) => {
		await new Promise((resolve) => setTimeout(resolve, 900));
		if (signal.aborted) return false;
		return !taken.includes(address) || `“${address}” is already in use`;
	};

	const button =
		'h-8 pointer-coarse:h-10 px-3 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-neutral-900 disabled:opacity-40 dark:focus-visible:outline-white';
</script>

<Stepper.Root class="w-full max-w-sm" focusTarget="field">
	{#snippet children({ index, count, error, isPending })}
		<div class="flex items-baseline justify-between text-sm">
			<Stepper.List class="m-0 list-none p-0">
				<Stepper.Item
					value="address"
					validate={checkAddress}
					class="mt-0 not-aria-[current=step]:hidden"
				>
					<Stepper.Title class="font-medium text-neutral-900 dark:text-white">
						Choose an address
					</Stepper.Title>
				</Stepper.Item>
				<Stepper.Item value="profile" class="mt-0 not-aria-[current=step]:hidden">
					<Stepper.Title class="font-medium text-neutral-900 dark:text-white">
						Your profile
					</Stepper.Title>
				</Stepper.Item>
			</Stepper.List>
			<span class="text-neutral-500 tabular-nums dark:text-neutral-400">{index + 1} of {count}</span
			>
		</div>
		<div class="mt-2 h-1 bg-neutral-200 dark:bg-neutral-800">
			<div
				class="h-full w-(--stepper-progress) bg-neutral-900 transition-[width] duration-300 motion-reduce:transition-none dark:bg-white"
			></div>
		</div>

		<div class="min-h-24 py-5">
			<Stepper.Content value="address" class="outline-none">
				<div
					dir="ltr"
					class="flex h-8 items-center border border-neutral-300 bg-white text-sm focus-within:border-neutral-900 has-aria-invalid:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-white dark:has-aria-invalid:border-red-400"
				>
					<span class="ps-2 text-neutral-500 dark:text-neutral-400">example.com/</span>
					<input
						aria-label="Address"
						aria-describedby="address-help"
						aria-invalid={error ? 'true' : undefined}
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
					{error ??
						(isPending ? 'We look for the address…' : 'Try “ada”, and then a different one.')}
				</p>
			</Stepper.Content>
			<Stepper.Content value="profile" class="outline-none">
				<input
					aria-label="Your name"
					placeholder="Your name"
					required
					class="h-8 w-full border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
				/>
			</Stepper.Content>
		</div>

		<div class="flex justify-end gap-2">
			<Stepper.Previous
				class="{button} border border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white"
			/>
			<Stepper.Next
				class="{button} min-w-20 bg-neutral-900 text-white data-[pending=true]:opacity-60 dark:bg-white dark:text-neutral-900"
			>
				{#snippet children({ isLast })}
					{isPending ? 'Wait…' : isLast ? 'Finish' : 'Next'}
				{/snippet}
			</Stepper.Next>
		</div>
	{/snippet}
</Stepper.Root>
