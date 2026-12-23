<script lang="ts">
	import { Checkbox } from '../index.js';

	type Props = {
		onSubmitted?: () => void;
		onKeydown?: (event: KeyboardEvent) => void;
	};

	let { onSubmitted, onKeydown }: Props = $props();

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onSubmitted?.();
	}
</script>

<form onsubmit={handleSubmit}>
	<Checkbox.Root name="terms" aria-label="Accept terms" onkeydown={onKeydown}>
		<Checkbox.Indicator>x</Checkbox.Indicator>
	</Checkbox.Root>
	<button type="submit">Submit</button>
</form>
