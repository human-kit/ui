<script>
	import { Stepper } from '@human-kit/ui/stepper';

	let { tick = 0 } = $props();
	const steps = ['account', 'team', 'review'];
</script>

<Stepper.Root>
	<Stepper.List>
		{#each steps as value (value)}
			<Stepper.Item {value}>
				<Stepper.Trigger>
					<Stepper.Indicator />
					<Stepper.Title>{value} {tick}</Stepper.Title>
				</Stepper.Trigger>
				<Stepper.Separator />
			</Stepper.Item>
		{/each}
	</Stepper.List>
	{#each steps as value (value)}
		<Stepper.Content {value}>The {value} step</Stepper.Content>
	{/each}
	<Stepper.Previous>Back</Stepper.Previous>
	<Stepper.Next>Continue</Stepper.Next>
</Stepper.Root>
