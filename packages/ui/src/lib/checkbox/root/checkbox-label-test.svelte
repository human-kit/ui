<script lang="ts">
	import { Checkbox } from '../index.js';

	type Props = {
		readonly?: boolean;
		/** An empty string leaves the name to the `<label>`. */
		ariaLabel?: string;
	};

	let { readonly = false, ariaLabel = 'Notifications' }: Props = $props();
</script>

<label for="notifications">Enable notifications</label>
<Checkbox.Root id="notifications" {readonly} aria-label={ariaLabel || undefined}>
	<Checkbox.Indicator>
		<span data-checkbox-icon="true">icon</span>
	</Checkbox.Indicator>
</Checkbox.Root>
