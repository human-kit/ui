<script lang="ts" generics="T, I extends string">
	/**
	 * The formula bar: the cell that has the focus, and its formula or value. A formula can be written here
	 * too, for one cell or for the whole column. It can be anywhere in the application: give it the handle
	 * of the grid.
	 */
	import { untrack } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import * as Button from '../../button/index.parts.js';
	import { Label } from '../../label/index.js';
	import Icon from '../icon.svelte';
	import { apiOf } from '../link.js';
	import Check from '../parts/check.svelte';
	import type { GridFormulaApi } from './index.js';
	import Field from './field.svelte';

	let {
		grid,
		class: className,
		...rest
	}: {
		/** The handle of a grid with `formulas`, from `gridFor`. */
		grid: { readonly formulas?: GridFormulaApi<T, I> };
	} & HTMLAttributes<HTMLDivElement> = $props();

	const formulas = $derived(apiOf<T>(grid)?.formulas as GridFormulaApi<T, I> | undefined);
	const cell = $derived(formulas?.active);
	/** An editor is open, in a cell or here. The buttons serve both, for a screen without keys. */
	const open = $derived(!!formulas?.editing);
	/** The user writes in the bar. */
	const editing = $derived(open && formulas!.bar.isWhole !== undefined);
	const words = $derived.by(() => {
		// The options of the grid are not reactive. The columns tell each new layout, also of a new language.
		void (grid as { visibleColumns?: unknown }).visibleColumns;
		return formulas?.bar.words();
	});
	const id = $props.id();

	let field = $state<ReturnType<typeof Field>>();
	/** The properties of the field: one time for each grid. */
	const fieldProps = $derived(
		formulas && words ? untrack(() => formulas.bar.props('', words.bar) as never) : undefined
	);
	$effect(() => {
		const link = formulas?.bar;
		if (!link || !field) return;
		untrack(() => link.attach(field));
		return () => link.attach(undefined);
	});
	// The field shows the cell that has the focus, unless the user writes in it.
	$effect(() => {
		const text = cell?.text ?? '';
		if (!field || editing) return;
		untrack(() => field!.set(text));
	});
	const whole = $derived(formulas?.bar.isWhole ?? cell?.kind === 'column');
</script>

{#if formulas && words && fieldProps}
	<div
		{...rest}
		class={['hkg-fbar', className]}
		role="group"
		aria-label={words.bar}
		data-editing={editing ? '' : undefined}
	>
		<span class="hkg-fbar-name" id="{id}-name">{cell?.name ?? words.noCell}</span>
		<span class="hkg-fbar-fx" aria-hidden="true">fx</span>
		<span
			class="hkg-in hkg-fbar-field"
			inert={!cell?.editable}
			title={cell?.error}
			data-error={cell?.error ? '' : undefined}
			data-readonly={cell?.editable ? undefined : ''}
		>
			<Field
				bind:this={field}
				{...fieldProps as import('svelte').ComponentProps<typeof Field>}
				describedby="{id}-name {id}-why"
			/>
		</span>
		<!-- The parts are always there, so that the bar keeps its height. -->
		<span class="hkg-fbar-actions">
			<!-- A press does not take the focus from the editor. -->
			<Button.Root
				class="hkg-btn hkg-icon"
				aria-label={words.accept}
				title={words.accept}
				disabled={!open}
				data-formula-action=""
				onpointerdown={(event: Event) => event.preventDefault()}
				onclick={formulas.bar.accept}
			>
				<Icon name="check" />
			</Button.Root>
			<Button.Root
				class="hkg-btn hkg-icon"
				aria-label={words.cancel}
				title={words.cancel}
				disabled={!open}
				data-formula-action=""
				onpointerdown={(event: Event) => event.preventDefault()}
				onclick={formulas.bar.cancel}
			>
				<Icon name="close" />
			</Button.Root>
		</span>
		<Label class="hkg-check hkg-fbar-whole" data-formula-action="">
			<Check
				checked={whole}
				disabled={!editing}
				onchange={(next) => formulas.bar.whole(next)}
				data-formula-action=""
			/>
			{words.wholeColumn}
		</Label>
		<span class="hkg-fbar-why" id="{id}-why" data-shown={cell?.error ? '' : undefined}
			>{cell?.error ?? ''}</span
		>
	</div>
{:else if !apiOf(grid)}
	<!-- The place of the bar until the grid starts, so that the page below it does not move. -->
	<div {...rest} class={['hkg-fbar', className]} aria-hidden="true">
		<div class="hkg-fbar-wait"></div>
	</div>
{/if}

<style>
	:global(:where(.hkg-fbar)) {
		/* Its bottom line lies on the top line of a grid that touches it: one line, not two. */
		z-index: 1;
		margin-bottom: -1px;
		position: relative;
		container-type: inline-size;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		padding: 0.5rem;
		border: 1px solid color-mix(in srgb, currentColor 11%, transparent);
		font-size: 0.875rem;
	}
	.hkg-fbar-wait {
		height: calc(2 * var(--hkg-control) + 0.5rem);
	}
	:global(:where(.hkg-fbar-name)) {
		flex: 0 1 14em;
		min-width: 6em;
		overflow: hidden;
		padding-inline-start: 0.25rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(:where(.hkg-fbar-fx)) {
		color: color-mix(in srgb, currentColor 65%, transparent);
		font-style: italic;
	}
	:global(.hkg-fbar-field) {
		position: relative;
		display: flex;
		flex: 1 1 14em;
		width: auto;
		padding: 0;
	}
	:global(.hkg-fbar-field[data-readonly]) {
		opacity: 0.6;
	}
	:global(.hkg-fbar-field[data-error]) {
		border-color: light-dark(#b3261e, #ff8a80);
	}
	:global(:where(.hkg-fbar-actions)) {
		display: inline-flex;
		gap: 0.25rem;
	}
	:global(:where(.hkg-fbar-whole:has([data-disabled]))) {
		opacity: 0.4;
		cursor: default;
	}
	:global(.hkg-fbar-whole > .hkg-box[data-disabled]) {
		opacity: 1;
	}
	/* The reason of an error lies over the grid while the bar has the focus, so nothing moves. In the
	   grid, the cell tells it. */
	/* In a narrow place, such as a phone, the field takes a whole line. The name of the cell and the
	   actions are on the next one. */
	@container (max-width: 640px) {
		:global(.hkg-fbar > .hkg-fbar-field) {
			order: -1;
			flex: 1 1 100%;
		}
		:global(.hkg-fbar > .hkg-fbar-fx) {
			display: none;
		}
		:global(.hkg-fbar > .hkg-fbar-name) {
			flex: 1 1 0;
			min-width: 4em;
			padding-inline-start: 0;
		}
		:global(.hkg-fbar > .hkg-fbar-whole) {
			gap: 0.375rem;
		}
	}
	:global(.hkg-fbar-why) {
		position: absolute;
		top: 100%;
		inset-inline-start: 0.5rem;
		z-index: 10;
		max-width: calc(100% - 1rem);
		box-sizing: border-box;
		padding: 0.25rem 0.5rem;
		border: 1px solid;
		background: var(--hkg-paper);
		color: light-dark(#b3261e, #ff8a80);
	}
	:global(.hkg-fbar:not(:focus-within) .hkg-fbar-why),
	:global(.hkg-fbar-why:not([data-shown])) {
		display: none;
	}
	@media (pointer: coarse) {
		.hkg-fbar-wait {
			height: calc(2 * var(--hkg-touch) + 0.5rem);
		}
	}
</style>
