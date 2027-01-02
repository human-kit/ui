<script lang="ts">
	import Input from './index.js';
	import TextArea from '../textarea/index.js';

	type Props = { multiline?: boolean; onCode?: (text: string) => void };
	let { multiline = false, onCode }: Props = $props();

	let code = $state('abcd');
	let card = $state('123');
	const toCapitals = (text: unknown) => {
		onCode?.(String(text));
		code = String(text).toUpperCase();
	};
	const toGroups = (text: unknown) => {
		card = String(text)
			.replace(/\D/g, '')
			.replace(/(\d{4})(?=\d)/g, '$1 ');
	};
</script>

<Input bind:value={() => card, toGroups} aria-label="Card" />
{#if multiline}
	<TextArea bind:value={() => code, toCapitals} aria-label="Code" />
{:else}
	<Input bind:value={() => code, toCapitals} aria-label="Code" />
{/if}
