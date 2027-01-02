<script lang="ts">
	import { Input } from '../input/index.js';
	import { TextArea } from '../textarea/index.js';

	// Owners that do not take a text as it is typed.
	let formatted = $state('');
	let cut = $state('');
	let refused = $state('7');
</script>

<Input
	aria-label="Formatted"
	value={formatted}
	oninput={(event) => (formatted = event.currentTarget.value.toUpperCase())}
/>
<TextArea aria-label="Cut" bind:value={() => cut, (next) => (cut = String(next).slice(0, 3))} />
<!-- Takes digits only. -->
<Input
	aria-label="Refused"
	bind:value={
		() => refused,
		(next) => {
			if (/^\d*$/.test(String(next))) refused = String(next);
		}
	}
/>

<output data-testid="state">{JSON.stringify({ formatted, cut, refused })}</output>
