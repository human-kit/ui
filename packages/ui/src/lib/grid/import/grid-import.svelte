<!--
	A button that opens the dialog of import. The steps of the dialog load when it opens.
-->
<script lang="ts" generics="A, E extends AnyColumn<A>, R extends Field<A> = never">
	import type { Snippet } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import type { Source } from '../core.js';
	import type { AnyColumn, Field } from '../types.js';
	import { en, es, type GridImportMessages } from './messages.js';
	import { connectImporter, type GridImporter } from './importer.js';
	import type { ImportLimits } from './read.js';
	import type { ImportKey, ImportResult } from './types.js';

	let {
		items,
		columns,
		required,
		onImport,
		open: openProp = $bindable(false),
		trigger = true,
		importer,
		locale,
		timeZone = 'local',
		limits,
		messages,
		children,
		class: className = '',
		...rest
	}: {
		/** The rows of the grid. They give the types of the fields. */
		items: readonly A[] | Source<A>;
		/** The columns of the grid. Each one with `accessorKey` is a field of the import. */
		columns: readonly E[];
		/** The fields that each row must have. */
		required?: readonly R[];
		/** Takes the rows. With a promise, the dialog waits, and a rejection keeps it open. */
		onImport: (
			result: ImportResult<A, NoInfer<ImportKey<A, E>>, NoInfer<R>>
		) => void | PromiseLike<unknown>;
		open?: boolean;
		/** `false` shows no button: open the dialog with `bind:open`, or call `importer.start`. */
		trigger?: boolean;
		/** The handle of `importerFor()`, to start an import from your code. */
		importer?: GridImporter;
		/** The language of the texts, numbers and dates. */
		locale?: string;
		timeZone?: 'local' | 'utc';
		limits?: ImportLimits;
		messages?: Partial<GridImportMessages>;
		/** The content of the button. */
		children?: Snippet;
		class?: string;
		[attribute: `data-${string}`]: unknown;
	} = $props();

	const open = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const localeStore = getLocaleContext()?.locale;
	const language = $derived(locale ?? $localeStore);
	const words = $derived({
		...(language?.toLowerCase().startsWith('es') ? es : en),
		...messages
	});

	/** `true` from the first time that the dialog opens. */
	let wanted = $state(false);
	$effect.pre(() => {
		if (open.value) wanted = true;
	});

	/** What came before the dialog opened: a file or a text. */
	let pending = $state.raw<File | string>();
	$effect.pre(() => {
		if (!importer) return;
		return connectImporter(importer, (input) => {
			pending = input;
			open.value = true;
		});
	});
</script>

{#if trigger}
	<Button.Root
		{...rest}
		class="hkg-btn hkg-imp-open {className}"
		onclick={() => (open.value = true)}
	>
		{#if children}{@render children()}{:else}{words.title}{/if}
	</Button.Root>
{/if}

<!-- The dialog and its steps load when it opens the first time. -->
{#if wanted}
	{#await import('./dialog.svelte') then { default: Modal }}
		<Modal
			bind:open={open.value}
			onclose={() => (pending = undefined)}
			panel={{
				items,
				columns: columns as never,
				required: required ?? [],
				onImport: onImport as never,
				words,
				locale: language,
				timeZone,
				limits,
				input: pending,
				close: () => (open.value = false)
			}}
		/>
	{/await}
{/if}

<style>
	:global(:where(.hkg-imp-open)) {
		min-height: 32px;
		padding: 4px 12px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		cursor: pointer;
	}
	:global(:where(.hkg-imp-open:hover)) {
		background: color-mix(in srgb, CanvasText 8%, Canvas);
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-imp-open)) {
			min-height: 40px;
		}
	}
</style>
