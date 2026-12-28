<script lang="ts" generics="T, I extends string">
	/**
	 * The formula bar: the cell that has the focus, and its formula or value. A formula can be written here
	 * too, for one cell or for the whole column. It can be anywhere in the application: give it the handle
	 * of the grid.
	 */
	import { untrack } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import * as Button from '../../button/index.parts.js';
	import * as Checkbox from '../../checkbox/index.parts.js';
	import { Label } from '../../label/index.js';
	import { apiOf } from '../link.js';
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
			class="hkg-fbar-field"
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
				class="hkg-fbar-button"
				aria-label={words.accept}
				title={words.accept}
				disabled={!open}
				data-formula-action=""
				onpointerdown={(event: Event) => event.preventDefault()}
				onclick={formulas.bar.accept}
			>
				<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
					<path d="M2 7.5l3.2 3.2L12 3.8" fill="none" stroke="currentColor" stroke-width="1.6" />
				</svg>
			</Button.Root>
			<Button.Root
				class="hkg-fbar-button"
				aria-label={words.cancel}
				title={words.cancel}
				disabled={!open}
				data-formula-action=""
				onpointerdown={(event: Event) => event.preventDefault()}
				onclick={formulas.bar.cancel}
			>
				<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
					<path d="M3.5 3.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" />
				</svg>
			</Button.Root>
		</span>
		<Label class="hkg-fbar-whole" data-formula-action="">
			<Checkbox.Root
				class="hkg-fbar-check"
				checked={whole}
				disabled={!editing}
				onCheckedChange={(next) => formulas.bar.whole(next)}
				data-formula-action=""
			>
				<Checkbox.Indicator>
					<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
						<path d="M1.5 5.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" />
					</svg>
				</Checkbox.Indicator>
			</Checkbox.Root>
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
	:global(.hkg-fbar) {
		/* Its bottom line lies on the top line of a grid that touches it: one line, not two. */
		z-index: 1;
		margin-bottom: -1px;
		position: relative;
		container-type: inline-size;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 8px;
		min-width: 0;
		padding: 4px 8px;
		border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
		font-size: 14px;
	}
	.hkg-fbar-wait {
		height: 64px;
	}
	:global(.hkg-fbar-name) {
		flex: 0 1 14em;
		min-width: 6em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		opacity: 0.8;
	}
	:global(.hkg-fbar-fx) {
		font-style: italic;
		opacity: 0.6;
	}
	:global(.hkg-fbar-field) {
		position: relative;
		display: flex;
		flex: 1 1 14em;
		min-width: 0;
		height: 30px;
		border: 1px solid color-mix(in srgb, CanvasText 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
	}
	:global(.hkg-fbar-field:focus-within) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -1px;
	}
	:global(.hkg-fbar-field[data-readonly]) {
		opacity: 0.6;
	}
	:global(.hkg-fbar-whole) {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
	}
	:global(.hkg-fbar-check) {
		display: inline-grid;
		place-items: center;
		width: 16px;
		height: 16px;
		box-sizing: border-box;
		border: 1px solid color-mix(in srgb, CanvasText 45%, transparent);
		border-radius: var(--hkg-radius, 4px);
		font-size: 12px;
		line-height: 1;
	}
	:global(.hkg-fbar-check[data-checked]) {
		background: var(--hkg-accent, Highlight);
		border-color: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
	}
	:global(.hkg-fbar-actions) {
		display: inline-flex;
		gap: 8px;
	}
	:global(.hkg-fbar-check:focus-visible),
	:global(.hkg-fbar-button:focus-visible) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: 2px;
	}
	:global(.hkg-fbar-actions) {
		display: inline-flex;
		gap: 4px;
	}
	:global(.hkg-fbar-button) {
		display: inline-grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1px solid color-mix(in srgb, CanvasText 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: transparent;
		color: inherit;
		cursor: pointer;
	}
	:global(.hkg-fbar-button:disabled),
	:global(.hkg-fbar-whole:has([data-disabled])) {
		opacity: 0.45;
		cursor: default;
	}
	:global(.hkg-fbar-field[data-error]) {
		border-color: #b3261e;
		border-color: light-dark(#b3261e, #ff8a80);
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
		}
	}
	:global(.hkg-fbar-why) {
		position: absolute;
		top: 100%;
		inset-inline-start: 8px;
		z-index: 10;
		max-width: calc(100% - 16px);
		box-sizing: border-box;
		padding: 2px 8px;
		border: 1px solid;
		background: Canvas;
		color: #b3261e;
		color: light-dark(#b3261e, #ff8a80);
	}
	:global(.hkg-fbar:not(:focus-within) .hkg-fbar-why),
	:global(.hkg-fbar-why:not([data-shown])) {
		display: none;
	}
	@media (pointer: coarse) {
		.hkg-fbar-wait {
			height: calc(2 * var(--hkg-touch, 44px) + 4px);
		}
		:global(.hkg-fbar-field) {
			height: var(--hkg-touch, 44px);
		}
		:global(.hkg-fbar-button) {
			width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
		:global(.hkg-fbar-whole) {
			min-height: var(--hkg-touch, 44px);
		}
	}
</style>
