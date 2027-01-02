<script>
	import { PinInput } from '@human-kit/ui/pin-input';

	let { tick = 0 } = $props();
</script>

<PinInput.Root length={6} otp disabled={tick % 2 === 1}>
	<PinInput.Label>Verification code {tick}</PinInput.Label>
	{#each { length: 6 }, index (index)}
		<PinInput.Cell />
	{/each}
</PinInput.Root>
