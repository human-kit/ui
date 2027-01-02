<script>
	import { Menubar } from '@human-kit/ui/menubar';

	let { tick = 0 } = $props();
</script>

<Menubar.Root aria-label="Editor {tick}">
	<Menubar.Menu value="file">
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Item>New file</Menubar.Item>
			<Menubar.Item>Open file</Menubar.Item>
			<Menubar.Separator />
			<Menubar.Item>Print</Menubar.Item>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu value="edit">
		<Menubar.Trigger disabled={tick % 2 === 1}>Edit</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Item>Undo</Menubar.Item>
			<Menubar.Item>Redo</Menubar.Item>
		</Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
