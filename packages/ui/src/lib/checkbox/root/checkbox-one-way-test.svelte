<script lang="ts">
	import { Checkbox } from '../index.js';

	let { checked, indeterminate }: { checked?: boolean; indeterminate?: boolean } = $props();
</script>

<Checkbox.Root {checked} {indeterminate} aria-label="Accept terms" />
