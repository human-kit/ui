<!-- The field of a new name. The module loads this file when the first one opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Button } from '../../button/index.js';
	import { Input } from '../../input/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import type { PanelProps } from '../columns/panel.svelte.js';
	import Sheet from '../parts/sheet.svelte';
	import type { RenameKit, RenameTarget } from './index.js';

	let { panel, kit, close }: PanelProps<RenameTarget, RenameKit> = $props();

	const uid = $props.id();
	/** The last panel stays until the next one, so that it can leave with its motion. */
	let last = $state.raw<RenameTarget | null>(null);
	$effect.pre(() => {
		if (panel.open) last = panel.open;
	});
</script>

{#snippet content()}
	{#if last}
		{#key last}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const entry = untrack(() => last!)}
			{@const words = kit.words()}
			<Sheet
				open={panel.open === entry}
				anchor={entry.anchor}
				title={entry.title}
				close={words.cancel}
				type
				onclose={() => close(entry)}
			>
				<form
					class="hkg-form"
					onsubmit={(event) => {
						event.preventDefault();
						const field = event.currentTarget.elements.namedItem('name') as HTMLInputElement;
						entry.apply(field.value);
						close(entry);
					}}
				>
					<div class="hkg-field">
						<label for="{uid}-name">{words.name}</label>
						<Input
							id="{uid}-name"
							name="name"
							class="hkg-in"
							value={entry.value}
							placeholder={entry.original}
							aria-describedby="{uid}-hint"
							autocomplete="off"
							onfocus={(event) => event.currentTarget.select()}
						/>
						<p class="hkg-hint" id="{uid}-hint">{words.hint(entry.original)}</p>
					</div>
					<div class="hkg-row hkg-end">
						<Button.Root class="hkg-btn" type="submit" data-primary>{words.apply}</Button.Root>
					</div>
				</form>
			</Sheet>
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()!}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
