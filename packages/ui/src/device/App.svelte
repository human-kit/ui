<script lang="ts">
	import Mention from '../lib/mention/index.js';
	import {
		Composer,
		createComposerSchema,
		mentionNodeSpec,
		type ComposerContext,
		type ComposerValue
	} from '../lib/composer/index.js';

	let {
		value,
		onContext,
		onSubmit
	}: {
		value?: ComposerValue;
		onContext: (context: ComposerContext) => void;
		onSubmit: (text: string) => void;
	} = $props();

	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
	const people = ['Ana', 'Bruno', 'Luis', 'Luz'].map((label) => ({ id: label, label }));
	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext(context);
	});
</script>

<Mention.Root id="people" triggers={[{ char: '@', items: people }]}>
	<Composer.Root
		{schema}
		defaultValue={value}
		submitOn="enter"
		onSubmit={({ text }) => onSubmit(text)}
		bind:context
	>
		<Composer.Content aria-label="Message" />
		<Composer.Toolbar aria-label="Tools">
			<Composer.Button data-send onPress={(composer) => composer.submit()}>Send</Composer.Button>
		</Composer.Toolbar>
		<Composer.Mention />
	</Composer.Root>
	<Mention.Popup>
		<Mention.List aria-label="People">
			{#snippet children(item)}<Mention.Item {item}>{item.label}</Mention.Item>{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
