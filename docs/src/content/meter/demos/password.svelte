<script lang="ts">
	import { Input, Label, Meter } from '@human-kit/ui';

	let password = $state('Sun7');

	const rules = [/.{8}/, /[a-z]/, /[A-Z]/, /\d/];
	const score = $derived(rules.filter((rule) => rule.test(password)).length);
	const words = ['No password', 'Weak', 'Weak', 'Fair', 'Strong'];
</script>

<div class="flex w-72 flex-col gap-3 text-sm text-neutral-900 dark:text-white">
	<Label for="new-password">New password</Label>
	<Input
		id="new-password"
		type="password"
		autocomplete="new-password"
		bind:value={password}
		class="h-8 w-full border border-neutral-300 bg-white px-3 text-base pointer-coarse:text-[16px] text-neutral-900 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:text-sm pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus-visible:outline-white"
	/>
	<Meter.Root
		value={score}
		max={4}
		low={3}
		high={3.5}
		optimum={4}
		aria-label="Password strength"
		aria-valuetext={words[score]}
	>
		<Meter.Track class="flex h-1.5 gap-1">
			{#each rules as _, index (index)}
				<Meter.Segment
					from={index}
					to={index + 1}
					class="flex-1 bg-neutral-200 data-filled:data-[status=critical]:bg-red-600 data-filled:data-[status=optimum]:bg-emerald-600 data-filled:data-[status=suboptimum]:bg-amber-500 dark:bg-neutral-800 forced-colors:data-filled:bg-[Highlight]!"
				/>
			{/each}
		</Meter.Track>
		<Meter.Value class="mt-2 block text-neutral-500 dark:text-neutral-400">
			{#snippet children({ value })}
				{words[value]}
			{/snippet}
		</Meter.Value>
	</Meter.Root>
</div>
