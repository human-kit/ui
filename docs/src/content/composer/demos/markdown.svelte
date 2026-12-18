<script lang="ts">
	import { Composer, type ComposerValue } from '@human-kit/ui/composer';
	import { fromMarkdown, toMarkdown } from '@human-kit/ui/composer/markdown';

	const start = [
		'**Release notes** for the *next* version:',
		'',
		'- A new `Composer` part',
		'- [Docs](https://ui.human-kit.com) for ~~old~~ new users',
		'',
		'> Write here or in the editor.'
	].join('\n');

	let value = $state<ComposerValue>(fromMarkdown(start));
	let markdown = $state(start);

	// Each side writes the other. The editor reports a new value; the text area parses on input.
	function fromEditor(next: ComposerValue) {
		markdown = toMarkdown(next);
	}

	function fromText(event: Event) {
		markdown = (event.currentTarget as HTMLTextAreaElement).value;
		value = fromMarkdown(markdown);
	}
</script>

<div class="grid w-full max-w-3xl gap-3 md:grid-cols-2">
	<Composer.Root
		bind:value
		onValueChange={fromEditor}
		class="border border-neutral-300 dark:border-neutral-700"
	>
		<Composer.Content
			aria-label="Rich text"
			class="composer-prose min-h-48 p-3 text-sm text-neutral-900 outline-none dark:text-neutral-100"
		/>
	</Composer.Root>
	<textarea
		aria-label="Markdown"
		class="min-h-48 border border-neutral-300 bg-transparent p-3 font-mono text-xs dark:border-neutral-700"
		value={markdown}
		oninput={fromText}
	></textarea>
</div>
