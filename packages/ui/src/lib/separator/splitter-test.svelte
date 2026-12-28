<script lang="ts">
	import Separator from './separator.svelte';
	import type { SeparatorOrientation } from './types.js';

	let {
		orientation = 'vertical',
		min = 0,
		max = 100,
		step = 1,
		largeStep = 10,
		disabled = false,
		dir = 'ltr',
		controls = 'pane',
		pane = 'before',
		onValueChange
	}: {
		orientation?: SeparatorOrientation;
		min?: number;
		max?: number;
		step?: number;
		largeStep?: number;
		disabled?: boolean;
		dir?: 'ltr' | 'rtl';
		controls?: string | null;
		pane?: 'before' | 'after';
		onValueChange?: (value: number) => void;
	} = $props();

	let value = $state(40);
</script>

<button type="button" data-testid="before">Before</button>
<div
	{dir}
	data-testid="container"
	style="display: flex; flex-direction: {orientation === 'vertical'
		? 'row'
		: 'column'}; width: 400px; height: 400px;"
>
	{#if pane === 'after'}
		<div style="flex: 1;">Rest</div>
	{:else}
		<div id="pane" style="flex: 0 0 {value}%;">Pane</div>
	{/if}
	<Separator
		{orientation}
		bind:value
		{min}
		{max}
		{step}
		{largeStep}
		{disabled}
		{pane}
		{onValueChange}
		aria-label="Resize the pane"
		aria-controls={controls ?? undefined}
		data-testid="splitter"
		style="flex: 0 0 8px; background: gray;"
	/>
	{#if pane === 'after'}
		<div id="pane" style="flex: 0 0 {value}%;">Pane</div>
	{:else}
		<div style="flex: 1;">Rest</div>
	{/if}
</div>
<span data-testid="value">{value}</span>
