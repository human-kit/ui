<script lang="ts">
	import { Dialog } from '../index.js';

	// A dialog whose open state is a bound variable, so a test can close it from outside the
	// component: a button in the panel and a timer that write `open = false`.
	let open = $state(false);

	let { trigger = true, tall = false }: { trigger?: boolean; tall?: boolean } = $props();

	export function closeFromOutside() {
		open = false;
	}

	/** As a shortcut of the app does. */
	export function openFromCode() {
		open = true;
	}
</script>

<Dialog.Root bind:open>
	{#if trigger}<Dialog.Trigger>Open Dialog</Dialog.Trigger>{/if}
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content>
			<Dialog.Title>Dialog Title</Dialog.Title>
			<button type="button" onclick={() => (open = false)}>Set open false</button>
			<Dialog.Close>Dismiss</Dialog.Close>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>

<button type="button">Elsewhere</button>
<p data-testid="outside-text">Outside text</p>
{#if tall}<div style="height: 5000px"></div>{/if}
