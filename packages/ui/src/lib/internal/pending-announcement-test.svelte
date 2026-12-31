<script lang="ts">
	import { Button } from '../button/index.js';
	import ComboBox from '../combobox/index.js';
	import { LocaleProvider } from '../locale-provider/index.js';

	let { kind, locale }: { kind: 'button' | 'combobox'; locale?: string } = $props();

	let pending = $state(false);
</script>

{#snippet control()}
	<button type="button" data-testid="start" onclick={() => (pending = true)}>Start</button>
	{#if kind === 'button'}
		<Button.Root {pending}>Save</Button.Root>
	{:else}
		<ComboBox.Root {pending} aria-label="Fruit">
			<ComboBox.Input aria-label="Fruit" />
			<ComboBox.Trigger />
		</ComboBox.Root>
	{/if}
{/snippet}

{#if locale}
	<LocaleProvider {locale}>{@render control()}</LocaleProvider>
{:else}
	{@render control()}
{/if}
