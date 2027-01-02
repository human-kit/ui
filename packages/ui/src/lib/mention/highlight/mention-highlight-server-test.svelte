<script lang="ts">
	import Mention from '../index.js';

	type Props = {
		field?: 'input' | 'textarea';
		/** Where the layer is in the markup. */
		order?: 'before' | 'after';
		/** Gives the layer the text styles and the size of the field. */
		styled?: boolean;
		/** More styles for the field, and for a styled layer. */
		both?: string;
		matchesField?: boolean;
		syncStyles?: boolean;
	};

	let {
		field = 'textarea',
		order = 'after',
		styled = true,
		both = '',
		...layerProps
	}: Props = $props();

	const value =
		'Ask @[Ana Gómez](user:1) about the date of the #[release](topic:1) with @[Carla Ruiz](user:3)';
	const box =
		'box-sizing: border-box; width: 250px; margin: 0; font: 16px/20px monospace; padding: 4px 10px; border: 2px solid;';
	const height = $derived(field === 'textarea' ? 'height: 112px;' : '');
</script>

{#snippet layer()}
	<Mention.Highlight
		{...layerProps}
		style="position: absolute; top: 0; left: 0; color: transparent; pointer-events: none; {styled
			? box + height + both
			: ''}"
	/>
{/snippet}

<Mention.Root id="served" triggers={[{ char: '@' }, { char: '#' }]}>
	<div style="position: relative; width: 250px;">
		{#if order === 'before'}{@render layer()}{/if}
		{#if field === 'input'}
			<Mention.Input aria-label="Line" defaultValue={value} style="display: block; {box}" />
		{:else}
			<Mention.Textarea
				aria-label="Comment"
				defaultValue={value}
				style="display: block; resize: none; {box} {height} {both}"
			/>
		{/if}
		{#if order === 'after'}{@render layer()}{/if}
	</div>
</Mention.Root>
