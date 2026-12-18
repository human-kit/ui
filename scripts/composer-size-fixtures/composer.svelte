<script lang="ts">
	import { Composer } from '../../packages/ui/src/lib/composer/index.js';

	const upload = async (file: File) => URL.createObjectURL(file);
</script>

<Composer.Root placeholder="Write" submitOn="enter" {upload}>
	<Composer.Toolbar aria-label="Formatting">
		<Composer.Toggle mark="bold">B</Composer.Toggle>
		<Composer.Toggle mark="italic">I</Composer.Toggle>
		<Composer.Toggle node="bulletList">List</Composer.Toggle>
		<Composer.Button command="undo">Undo</Composer.Button>
		<Composer.UploadTrigger>Attach</Composer.UploadTrigger>
	</Composer.Toolbar>
	<Composer.Content aria-label="Message" />
	<Composer.Attachments />
</Composer.Root>
