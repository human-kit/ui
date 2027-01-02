<script>
	import { Composer } from '@human-kit/ui/composer';
	import { toHTML } from '@human-kit/ui/composer/html';
	import { fromMarkdown, toMarkdown } from '@human-kit/ui/composer/markdown';

	let { tick = 0 } = $props();
	let exported = $state('');
	const value = $derived(fromMarkdown(`**Draft** ${tick}`));
</script>

<Composer.Root
	defaultValue={value}
	onValueChange={(next) => (exported = toHTML(next) + toMarkdown(next))}
>
	<Composer.Content aria-label="Message" />
</Composer.Root>
<output>{exported}</output>
