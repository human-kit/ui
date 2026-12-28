<!-- The field of a new name. The module loads this file when the first one opens. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Button } from '../../button/index.js';
	import { Input } from '../../input/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Popover } from '../../popover/index.js';
	import { adoptPanels } from '../filter/panel-styles.js';
	import type { PanelProps } from '../columns/panel.svelte.js';
	import type { RenameKit, RenameTarget } from './index.js';

	let { panel, kit, close }: PanelProps<RenameTarget, RenameKit> = $props();

	$effect.pre(() => {
		if (panel.open) adoptPanels(panel.open.anchor);
	});

	const uid = $props.id();
</script>

{#snippet content()}
	{#if panel.open}
		{#key panel.open}
			<!-- The panel reads its own entry once: it still closes after the state has the next one. -->
			{@const open = untrack(() => panel.open!)}
			{@const words = kit.words()}
			<Popover.Root
				open
				triggerRef={open.anchor}
				onOpenChange={(next) => {
					if (!next) close(open);
				}}
			>
				<Popover.Content
					placement="bottom-start"
					class="hkg-panel"
					data-sheet
					aria-label={open.title}
				>
					<form
						class="hkg-form"
						onsubmit={(event) => {
							event.preventDefault();
							const field = event.currentTarget.elements.namedItem('name') as HTMLInputElement;
							open.apply(field.value);
							close(open);
						}}
					>
						<label for="{uid}-name">{words.name}</label>
						<Input
							id="{uid}-name"
							name="name"
							class="hkg-in"
							value={open.value}
							placeholder={open.original}
							aria-describedby="{uid}-hint"
							autocomplete="off"
							onfocus={(event) => event.currentTarget.select()}
						/>
						<small id="{uid}-hint">{words.hint(open.original)}</small>
						<div class="hkg-row hkg-end">
							<Button.Root class="hkg-btn" onclick={() => close(open)}>{words.cancel}</Button.Root>
							<Button.Root class="hkg-btn" type="submit" data-primary>{words.apply}</Button.Root>
						</div>
					</form>
				</Popover.Content>
			</Popover.Root>
		{/key}
	{/if}
{/snippet}

{#if kit.locale()}
	<LocaleProvider locale={kit.locale()!}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}
