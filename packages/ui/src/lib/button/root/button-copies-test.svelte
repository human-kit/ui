<script lang="ts">
	import { Button } from '../index.js';

	let open = $state(false);
	let clicks = $state(0);
</script>

<!-- Nothing to spread: the plain copy. -->
<Button.Root aria-label="Plain" onclick={() => clicks++}>Plain</Button.Root>

<!-- Only the attributes of a trigger, without a value at first: the trigger copy. -->
<Button.Root
	aria-label="Trigger"
	aria-expanded={open || undefined}
	aria-controls={open ? 'panel' : undefined}
	data-state={open ? 'open' : undefined}
	onclick={() => (open = !open)}
>
	Trigger
</Button.Root>

<!-- An attribute that the button does not name: the spread copy. -->
<Button.Root aria-label="Spread" title={open ? 'Close' : undefined}>Spread</Button.Root>

<output data-testid="clicks">{clicks}</output>
