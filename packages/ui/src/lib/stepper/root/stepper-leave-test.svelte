<script lang="ts">
	import { fade } from 'svelte/transition';
	import * as Stepper from '../index.parts.js';

	let {
		steps,
		leave,
		panels = false,
		byIndex = false,
		value,
		first
	}: {
		steps: string[];
		/** How an item leaves, and with `panels` also its panel. */
		leave: { delay?: number; duration: number };
		panels?: boolean;
		/** Keys the items by their place: an item then takes the value of the next step. */
		byIndex?: boolean;
		value?: string;
		/** A step before the others, in a wrapper that is in the list with or without it. */
		first?: string | null;
	} = $props();
</script>

<Stepper.Root linear={false} {value}>
	<Stepper.List>
		{#if first !== undefined}
			<div>
				{#if first}
					<Stepper.Item value={first}>
						<Stepper.Trigger>
							<Stepper.Indicator />
							<Stepper.Title>{first}</Stepper.Title>
						</Stepper.Trigger>
					</Stepper.Item>
				{/if}
			</div>
		{/if}
		{#each steps as value, index (byIndex ? index : value)}
			<div out:fade={leave}>
				<Stepper.Item {value}>
					<Stepper.Trigger>
						<Stepper.Indicator />
						<Stepper.Title>{value}</Stepper.Title>
					</Stepper.Trigger>
				</Stepper.Item>
			</div>
		{/each}
	</Stepper.List>
	{#each steps as value (value)}
		<div out:fade={panels ? leave : { duration: 0 }}>
			<Stepper.Content {value}><input aria-label="Field {value}" /></Stepper.Content>
		</div>
	{/each}
</Stepper.Root>
