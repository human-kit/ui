<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';
	import { TagsInput } from '../index.js';

	type RootProps = Omit<ComponentProps<typeof TagsInput.Root>, 'children' | 'value'>;

	let {
		initial,
		root = {},
		placeholder = 'Add a tag',
		dir,
		locale = 'en',
		native = false,
		onsubmit,
		onkeydown,
		oninput
	}: {
		/** The value of the parent. Without it, the component keeps its own. */
		initial?: string[];
		root?: RootProps;
		placeholder?: string;
		dir?: 'ltr' | 'rtl';
		locale?: string;
		/** Lets the form use the validation of the browser and submit. */
		native?: boolean;
		onsubmit?: (entries: [string, string][]) => void;
		onkeydown?: (event: KeyboardEvent) => void;
		oninput?: (event: Event) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(initial);

	export function setValue(next: string[]) {
		value = next;
	}

	export function getValue() {
		return $state.snapshot(value);
	}
</script>

{#snippet parts(rejection: { message: string } | null)}
	<TagsInput.Label>Labels</TagsInput.Label>
	<TagsInput.Control data-testid="control" style="padding:12px;border:1px solid">
		<TagsInput.Tags>
			{#snippet children({ item })}
				<TagsInput.Tag data-testid="tag-{item.value}">
					{item.label}
					<TagsInput.TagRemove />
				</TagsInput.Tag>
			{/snippet}
		</TagsInput.Tags>
		<TagsInput.Input {placeholder} {onkeydown} {oninput} />
		<TagsInput.Clear />
	</TagsInput.Control>
	<p data-testid="message">{rejection?.message}</p>
{/snippet}

<div {dir}>
	<LocaleProvider {locale}>
		<form
			data-testid="form"
			novalidate={!native}
			onsubmit={(event) => {
				event.preventDefault();
				onsubmit?.([...new FormData(event.currentTarget)] as [string, string][]);
			}}
		>
			{#if initial}
				<TagsInput.Root {...root} bind:value data-testid="root">
					{#snippet children({ rejection })}{@render parts(rejection)}{/snippet}
				</TagsInput.Root>
			{:else}
				<TagsInput.Root {...root} data-testid="root">
					{#snippet children({ rejection })}{@render parts(rejection)}{/snippet}
				</TagsInput.Root>
			{/if}
			<button type="submit">Save</button>
			<button type="reset">Reset</button>
		</form>
	</LocaleProvider>
	<output data-testid="value">{JSON.stringify(value ?? null)}</output>
	<button type="button">After</button>
</div>
