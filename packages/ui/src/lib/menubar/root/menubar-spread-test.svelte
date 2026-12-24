<!-- A root that gets all of its props from one spread, with no binding. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Menubar } from '../index.js';

	let props: Omit<ComponentProps<typeof Menubar.Root>, 'children'> = $props();
</script>

<Menubar.Root {...props} aria-label="Application">
	<Menubar.Menu value="file">
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content><Menubar.Item>New</Menubar.Item></Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
