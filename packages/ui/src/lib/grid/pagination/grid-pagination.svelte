<script lang="ts">
	import Icon from '../icon.svelte';
	/** The controls of the pages of a grid with `pagination`. */
	import * as Pagination from '../../pagination/index.parts.js';
	import * as Select from '../../select/index.parts.js';
	import { en, es, type PaginationMessages } from './messages.js';
	import { apiOf } from '../link.js';
	import type { GridPaginationApi, PageSize } from './index.js';

	let {
		grid,
		pageSizes = [25, 50, 100],
		messages,
		class: className = '',
		...rest
	}: {
		/** The handle of a grid with `pagination`, from `gridFor`. */
		grid: { readonly pagination?: GridPaginationApi };
		/** The choices of rows on each page. An empty list removes the choice. */
		pageSizes?: readonly PageSize[];
		messages?: Partial<PaginationMessages>;
		class?: string;
		[attribute: `data-${string}` | `aria-${string}`]: unknown;
	} = $props();

	const pages = $derived(apiOf(grid)?.pagination);
	const words = $derived({
		...(pages?.locale?.toLowerCase().startsWith('es') ? es : en),
		...messages
	});
	const num = (value: number) => value.toLocaleString(pages?.locale);
	const nameOf = (size: PageSize) => (size === 'auto' ? words.auto : num(size));
	const items = $derived(pageSizes.map((size) => ({ id: String(size), name: nameOf(size) })));
</script>

{#snippet step(
	Step: typeof Pagination.First,
	name: string,
	sign: 'first' | 'previous' | 'next' | 'last'
)}
	<!-- At an end the button keeps its place in the tab order, as the other buttons of the grid do. -->
	<Step class="hkg-page-button" aria-label={name} title={name} tabindex={0}>
		<Icon name={sign} />
	</Step>
{/snippet}

{#if pages}
	<Pagination.Root
		{...rest}
		class="hkg-pages {className}"
		aria-label={words.label}
		data-grid-pagination
		bind:page={() => pages.page, (next) => pages.setPage(next!)}
		count={pages.totalKnown ? pages.pageCount : undefined}
		hasNext={pages.page < pages.pageCount}
	>
		{#if items.length}
			<div class="hkg-page-size">
				<Select.Root
					{items}
					value={String(pages.pageSize)}
					controlledValue
					onChange={(value) =>
						pages.setPageSize(value === 'auto' ? 'auto' : Number(value as string))}
				>
					<Select.Label>{words.size}</Select.Label>
					<Select.Trigger class="hkg-page-trigger">
						<Select.Value />
						<Icon name="down" />
					</Select.Trigger>
					<Select.Popover class="hkg-page-popover">
						<Select.List>
							{#each items as item (item.id)}
								<Select.Item id={item.id} class="hkg-page-item">{item.name}</Select.Item>
							{/each}
						</Select.List>
					</Select.Popover>
				</Select.Root>
			</div>
		{/if}
		<span class="hkg-page-range" role="status">
			{pages.totalKnown
				? words.range(num(pages.from), num(pages.to), num(pages.total))
				: words.openRange(num(pages.from), num(pages.to))}
		</span>
		<div class="hkg-page-buttons">
			{@render step(Pagination.First, words.first, 'first')}
			{@render step(Pagination.Previous, words.previous, 'previous')}
			<!-- The numbers, or in a narrow place the page as text. The styles show one of the two. -->
			{#if pages.totalKnown}
				<Pagination.List class="hkg-page-list">
					{#snippet children(place)}
						<Pagination.Item
							{place}
							class={typeof place === 'number' ? 'hkg-page-button' : 'hkg-page-gap'}
							aria-label={typeof place === 'number' ? words.pageName(num(place)) : undefined}
						>
							{typeof place === 'number' ? num(place) : '…'}
						</Pagination.Item>
					{/snippet}
				</Pagination.List>
			{/if}
			<span class="hkg-page-number" data-open={pages.totalKnown ? undefined : ''}>
				{pages.totalKnown
					? words.page(num(pages.page), num(pages.pageCount))
					: words.pageName(num(pages.page))}
			</span>
			{@render step(Pagination.Next, words.next, 'next')}
			<!-- With no total there is no last page to go to. -->
			{#if pages.totalKnown}
				{@render step(Pagination.Last, words.last, 'last')}
			{/if}
		</div>
	</Pagination.Root>
{:else if !apiOf(grid)}
	<!-- The place of the controls until the grid starts, so that the page below them does not move. -->
	<div {...rest} class="hkg-pages {className}" data-grid-pagination aria-hidden="true">
		<div class="hkg-page-wait"></div>
	</div>
{/if}

<style>
	/* The width comes from the place of the controls, and the styles below ask for it. */
	:global(:where(.hkg-pages)) {
		container: hkg-pages / inline-size;
		box-sizing: border-box;
		width: 100%;
		min-width: min(18rem, 100%);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 8px 24px;
		padding-block: 8px;
		font-variant-numeric: tabular-nums;
	}
	.hkg-page-wait {
		height: 32px;
	}
	:where(.hkg-page-size, .hkg-page-buttons) {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	:where(.hkg-page-size) {
		gap: 8px;
	}
	:where(.hkg-page-number) {
		display: none;
		min-width: 9em;
		text-align: center;
	}
	:where(.hkg-page-number[data-open]) {
		display: block;
		min-width: 7em;
	}
	:global(:where(.hkg-page-list)) {
		display: flex;
		align-items: center;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	:global(:where(.hkg-page-gap)) {
		display: inline-block;
		min-width: 32px;
		text-align: center;
	}
	@container hkg-pages (max-width: 439px) {
		:global(:where(.hkg-page-list)) {
			display: none;
		}
		:where(.hkg-page-number) {
			display: block;
		}
	}
	@media (pointer: coarse) {
		@container hkg-pages (max-width: 559px) {
			:global(:where(.hkg-page-list)) {
				display: none;
			}
			:where(.hkg-page-number) {
				display: block;
			}
		}
	}
	:global(:where(.hkg-page-button, .hkg-page-trigger)) {
		min-width: 32px;
		height: 32px;
		padding-inline: 8px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	:global(:where(.hkg-page-button[aria-current='page'])),
	:global(:where(.hkg-page-button[aria-current='page']:hover)) {
		border-color: CanvasText;
		background: CanvasText;
		color: Canvas;
		font-weight: 600;
	}
	:global(:where(.hkg-page-button[aria-disabled='true'])) {
		opacity: 0.4;
		cursor: default;
	}
	:global(
		:where(
			.hkg-page-button:not([aria-disabled='true'], [aria-current='page']):hover,
			.hkg-page-trigger:hover
		)
	) {
		background: color-mix(in srgb, CanvasText 8%, Canvas);
	}
	:global(:where(.hkg-page-button, .hkg-page-trigger):focus-visible) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: 1px;
	}
	:global(:where(.hkg-page-popover)) {
		min-width: 8em;
		padding: 4px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
	}
	:global(:where(.hkg-page-item)) {
		padding: 6px 10px;
		border-radius: var(--hkg-radius, 4px);
		cursor: pointer;
	}
	:global(:where(.hkg-page-item[data-focused], .hkg-page-item:hover)) {
		background: color-mix(in srgb, CanvasText 10%, transparent);
	}
	:global(:where(.hkg-page-item[aria-selected='true'])) {
		font-weight: 600;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-page-button, .hkg-page-trigger)) {
			min-width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-page-button[aria-current='page'])) {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
			color: HighlightText;
		}
	}
	/* In a narrow place, the controls take two lines. */
	@container hkg-pages (max-width: 599px) {
		.hkg-page-wait {
			height: 72px;
		}
	}
	@media (pointer: coarse) {
		.hkg-page-wait {
			height: var(--hkg-touch, 44px);
		}
		@container hkg-pages (max-width: 599px) {
			.hkg-page-wait {
				height: calc(2 * var(--hkg-touch, 44px) + 8px);
			}
		}
	}
	/* A phone: a line for the rows, and one for the pages. Each one uses the full width. */
	@container hkg-pages (max-width: 439px) {
		:where(.hkg-page-range) {
			margin-inline-start: auto;
		}
		:where(.hkg-page-buttons) {
			flex: 1 1 100%;
			justify-content: space-between;
		}
	}
	/* The four buttons and the page stay in one line. */
	@container hkg-pages (max-width: 319px) {
		:global(:where(.hkg-page-buttons .hkg-page-button)) {
			min-width: 36px;
			padding-inline: 4px;
		}
		:where(.hkg-page-number) {
			min-width: 0;
			white-space: nowrap;
		}
	}
</style>
