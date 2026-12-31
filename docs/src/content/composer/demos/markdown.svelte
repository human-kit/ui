<script lang="ts">
	import { TextArea } from '@human-kit/ui';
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

	// The two panes share one line: the pane with the focus draws its own on top.
	const pane =
		'relative flex min-w-0 flex-col border border-neutral-300 bg-white transition-colors focus-within:z-1 focus-within:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-950 dark:focus-within:border-neutral-400';
	const title = 'px-3 pt-2 text-xs text-neutral-500 dark:text-neutral-400';
	const field =
		'min-h-44 grow px-3 pt-2 pb-3 text-base pointer-coarse:text-[16px] text-neutral-900 outline-none dark:text-neutral-100';
</script>

<div class="grid w-full max-w-3xl lg:grid-cols-2">
	<Composer.Root bind:value onValueChange={fromEditor} class={pane}>
		<span class={title} aria-hidden="true">Rich text</span>
		<Composer.Content aria-label="Rich text" class="markdown-prose {field} sm:text-sm" />
	</Composer.Root>
	<div class="{pane} -mt-px lg:-ms-px lg:mt-0">
		<!-- The server cannot see where a line wraps. `field-sizing-content` gives it the height; in a
		     browser without it, the 8 rows hold the wrapped text on a phone. -->
		<label for="composer-markdown" class={title}>Markdown</label>
		<TextArea
			id="composer-markdown"
			value={markdown}
			oninput={fromText}
			spellcheck={false}
			autoResize
			rows={8}
			class="{field} field-sizing-content resize-none bg-transparent font-mono sm:text-xs/5"
		/>
	</div>
</div>

<style>
	:global {
		.markdown-prose {
			:where(p, ul, ol, li, blockquote, pre) {
				margin: 0;
			}
			:where(p, ul, ol, blockquote, pre) + :where(p, ul, ol, blockquote, pre) {
				margin-top: 0.5rem;
			}
			ul,
			ol {
				list-style: disc;
				padding: 0;
				padding-inline-start: 1.25rem;
			}
			ol {
				list-style: decimal;
			}
			li + li {
				margin-top: 0.25rem;
			}
			blockquote {
				border-inline-start: 2px solid color-mix(in oklab, currentColor 30%, transparent);
				padding-inline-start: 0.75rem;
			}
			pre,
			:not(pre) > code {
				background: color-mix(in oklab, currentColor 8%, transparent);
				font-family: var(--font-mono);
				font-size: 0.9em;
			}
			pre {
				padding: 0.5rem;
				white-space: pre-wrap;
			}
			:not(pre) > code {
				padding: 0.125em 0.25em;
			}
			a {
				text-decoration: underline;
				text-underline-offset: 2px;
			}
		}
	}
</style>
