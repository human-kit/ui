<script lang="ts">
	import Mention from '../../packages/ui/src/lib/mention/index.js';
	import {
		Composer,
		createComposerSchema,
		mentionNodeSpec
	} from '../../packages/ui/src/lib/composer/index.js';

	const upload = async (file: File) => URL.createObjectURL(file);
	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
	const people = [{ id: '1', label: 'Ana' }];
</script>

<Mention.Root triggers={[{ char: '@', items: people }]}>
	<Composer.Root {schema} placeholder="Write" submitOn="enter" {upload}>
		<Composer.Toolbar aria-label="Formatting">
			<Composer.Toggle mark="bold">B</Composer.Toggle>
			<Composer.Toggle mark="italic">I</Composer.Toggle>
			<Composer.Toggle node="bulletList">List</Composer.Toggle>
			<Composer.Button command="undo">Undo</Composer.Button>
			<Composer.UploadTrigger>Attach</Composer.UploadTrigger>
		</Composer.Toolbar>
		<Composer.Content aria-label="Message" />
		<Composer.Attachments />
		<Composer.Mention />
	</Composer.Root>
	<Mention.Popup>
		<Mention.Loading />
		<Mention.Empty />
		<Mention.List>
			{#snippet children(person)}
				<Mention.Item item={person}>{person.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
