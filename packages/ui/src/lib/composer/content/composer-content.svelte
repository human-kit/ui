<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { untrack } from 'svelte';
	import { renderDocument } from '../core/render-html.js';
	import { getComposerContext } from '../root/context.svelte.js';
	import { getMentionContext } from '../../mention/root/context.js';
	import type { ComposerContentProps } from '../types.js';

	let {
		class: className,
		style,
		element: elementProp = $bindable(),
		...rest
	}: ComposerContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const composer = getComposerContext();

	// The editor needs `pre-wrap` to keep spaces and line breaks as the user types them. The
	// server render has it too, so the text does not move when the editor mounts.
	const baseStyle = 'white-space: pre-wrap; overflow-wrap: break-word;';

	// The server writes the document as the markup that the editor makes. The client renders an
	// empty element: on hydration it keeps the server markup until the editor mounts on the same
	// element and takes over its children.
	const html = browser
		? ''
		: renderDocument(composer.state.doc, { editor: true, placeholder: composer.placeholder });

	// `Composer.Mention` sets the attribute in the browser. The server writes this element before it
	// comes to that part, and the root of the mentions and the node in the schema tell of it.
	const hasMentions = !browser && !!getMentionContext() && !!composer.schema.nodes.mention;

	$effect(() => {
		const target = element;
		if (!target) return;
		// Untracked: the view reads the editor state, and a new state must not mount it again.
		return untrack(() => composer.mount(target));
	});

	const render = browser ? contentClient : contentServer;
</script>

{#snippet contentClient()}
	<div
		{...rest}
		bind:this={() => element, (node) => (elementProp = element = node)}
		class={className ? `ProseMirror ${className}` : 'ProseMirror'}
		style={style ? `${baseStyle} ${style}` : baseStyle}
		translate="no"
		role="textbox"
		aria-multiline="true"
		enterkeyhint={rest.enterkeyhint ?? composer.enterKeyHint}
		aria-placeholder={composer.placeholder}
		aria-disabled={composer.disabled || undefined}
		aria-readonly={composer.readonly || undefined}
		data-composer-content=""
		data-empty={composer.isEmpty || undefined}
		data-focused={composer.focused || undefined}
		data-disabled={composer.disabled || undefined}
		data-readonly={composer.readonly || undefined}
	></div>
{/snippet}

<!-- The server element is editable: the text typed before the editor mounts stays, and the editor
     takes it over when it mounts (see `mount` on the context). -->
{#snippet contentServer()}
	<div
		{...rest}
		contenteditable={composer.editable ? 'true' : undefined}
		class={className ? `ProseMirror ${className}` : 'ProseMirror'}
		style={style ? `${baseStyle} ${style}` : baseStyle}
		translate="no"
		role="textbox"
		aria-multiline="true"
		aria-autocomplete={hasMentions ? 'list' : undefined}
		enterkeyhint={rest.enterkeyhint ?? composer.enterKeyHint}
		aria-placeholder={composer.placeholder}
		aria-disabled={composer.disabled || undefined}
		aria-readonly={composer.readonly || undefined}
		data-composer-content=""
		data-empty={composer.isEmpty || undefined}
		data-disabled={composer.disabled || undefined}
		data-readonly={composer.readonly || undefined}
	>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- the markup of the schema, escaped by the renderer -->
		{@html html}
	</div>
{/snippet}

{@render render()}
