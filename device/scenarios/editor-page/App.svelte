<script lang="ts">
	import Mention from '../src/lib/mention/index.js';
	import { Composer, createComposerSchema, mentionNodeSpec } from '../src/lib/composer/index.js';

	let { engine, name, value, submitOn = 'none', hasSendButton, onContext, onChange, onSubmit }: any = $props();
	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
	const people = ['Ana', 'Bruno', 'Luis', 'Luz'].map((label) => ({ id: `user:${label}`, label }));
	let context = $state<any>();
	$effect(() => {
		if (context) onContext(context);
	});
</script>

<div id="info">{engine === 'old' ? 'OLD editor' : 'NEW editor'} | {name}</div>
<Mention.Root id="people" triggers={[{ char: '@', items: people }]}>
	<Composer.Root {schema} defaultValue={value} {submitOn} {hasSendButton} {onSubmit} onValueChange={onChange} bind:context>
		<!-- The menu of a selection opens over the text, so the buttons are under the editor. -->
		<Composer.Content aria-label="Message" />
		<Composer.Toolbar aria-label="Format">
			<Composer.Toggle mark="bold" data-target="bold">Bold</Composer.Toggle>
			<Composer.Toggle node="bulletList" data-target="list">List</Composer.Toggle>
			<Composer.Button command="undo" data-target="undo">Undo</Composer.Button>
			<Composer.Button command="redo" data-target="redo">Redo</Composer.Button>
			<Composer.Button data-target="send" onPress={(composer) => composer.submit()}>Send</Composer.Button>
		</Composer.Toolbar>
		<Composer.Mention />
	</Composer.Root>
	<Mention.Popup>
		<Mention.List aria-label="People">
			{#snippet children(item: any)}<Mention.Item {item}>{item.label}</Mention.Item>{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
