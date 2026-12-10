<script lang="ts">
	import { Popover } from '../index.js';
</script>

<!-- Two non-modal popovers, which close on blur: a test closes one and opens the other before
     the next frame. -->
<Popover.Root>
	<Popover.Trigger>First</Popover.Trigger>
	<Popover.Content nonModal>
		<button type="button">Alpha</button>
	</Popover.Content>
</Popover.Root>

<Popover.Root>
	<Popover.Trigger>Second</Popover.Trigger>
	<Popover.Content nonModal>
		<button type="button">Beta</button>
	</Popover.Content>
</Popover.Root>
