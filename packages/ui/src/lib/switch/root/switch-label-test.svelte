<script lang="ts">
	import { Switch } from '../index.js';

	type Props = {
		readonly?: boolean;
		/** An empty string leaves the name to the `<label>`. */
		ariaLabel?: string;
	};

	let { readonly = false, ariaLabel = 'Notifications' }: Props = $props();
</script>

<label for="notifications">Notifications</label>
<Switch.Root id="notifications" {readonly} aria-label={ariaLabel || undefined}>
	<Switch.Thumb />
</Switch.Root>
