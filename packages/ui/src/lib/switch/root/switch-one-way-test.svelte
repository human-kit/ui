<script lang="ts">
	import { Switch } from '../index.js';

	let { checked }: { checked?: boolean } = $props();
</script>

<Switch.Root {checked} aria-label="Enable notifications" />
