<script lang="ts">
	import Icon from '../icon.svelte';
	/** The controls of the pages of a grid with `pagination`. */
	import * as Pagination from '../../pagination/index.parts.js';
	import Choice from '../parts/choice.svelte';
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
	const items = $derived(pageSizes.map((size) => [String(size), nameOf(size)] as const));
</script>

{#snippet step(
	Step: typeof Pagination.First,
	name: string,
	sign: 'first' | 'previous' | 'next' | 'last'
)}
	<!-- At an end the button keeps its place in the tab order, as the other buttons of the grid do. -->
	<Step
		class="hkg-btn hkg-icon"
		data-plain
		data-step={sign}
		aria-label={name}
		title={name}
		tabindex={0}
	>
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
		siblings={0}
	>
		{#if items.length}
			<div class="hkg-page-size">
				<span aria-hidden="true">{words.size}</span>
				<Choice
					label={words.size}
					value={String(pages.pageSize)}
					options={items}
					onchange={(value) => pages.setPageSize(value === 'auto' ? 'auto' : Number(value))}
				/>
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
			{#if pages.totalKnown}
				<Pagination.List class="hkg-page-list">
					{#snippet children(place)}
						<Pagination.Item
							{place}
							class={typeof place === 'number' ? 'hkg-btn hkg-icon' : 'hkg-page-gap'}
							data-plain
							aria-label={typeof place === 'number' ? words.pageName(num(place)) : undefined}
						>
							{typeof place === 'number' ? num(place) : '…'}
						</Pagination.Item>
					{/snippet}
				</Pagination.List>
			{:else}
				<span class="hkg-page-number">{words.pageName(num(pages.page))}</span>
			{/if}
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
		gap: 0.5rem 1.5rem;
		padding-block: 0.5rem;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}
	.hkg-page-wait {
		height: var(--hkg-control);
	}
	:where(.hkg-page-size, .hkg-page-buttons) {
		display: flex;
		align-items: center;
	}
	:where(.hkg-page-size) {
		gap: 0.5rem;
	}
	:where(.hkg-page-number) {
		min-width: 7em;
		text-align: center;
	}
	:global(:where(.hkg-page-list)) {
		display: flex;
		align-items: center;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	:global(:where(.hkg-page-gap)) {
		display: inline-block;
		min-width: var(--hkg-control);
		text-align: center;
	}
	@media (pointer: coarse) {
		.hkg-page-wait {
			height: var(--hkg-touch);
		}
		:global(:where(.hkg-page-gap)) {
			min-width: var(--hkg-touch);
		}
	}
	/* In a narrow place, the controls take two lines: one for the rows, and one for the pages. */
	@container hkg-pages (max-width: 42rem) {
		.hkg-page-wait {
			height: calc(2 * var(--hkg-control) + 0.5rem);
		}
		:where(.hkg-page-range) {
			margin-inline-start: auto;
		}
		:where(.hkg-page-buttons) {
			flex: 1 1 100%;
			justify-content: center;
		}
		/* The first and the last page are in the numbers. */
		:global(
			:where(.hkg-page-buttons:has(.hkg-page-list)) > :is([data-step='first'], [data-step='last'])
		) {
			display: none;
		}
	}
	@media (pointer: coarse) {
		@container hkg-pages (max-width: 42rem) {
			.hkg-page-wait {
				height: calc(2 * var(--hkg-touch) + 0.5rem);
			}
		}
	}
	/* Seven buttons in one line, also on the smallest phone. */
	@container hkg-pages (max-width: 20rem) {
		:global(:where(.hkg-page-buttons) .hkg-icon),
		:global(:where(.hkg-page-buttons) .hkg-page-gap) {
			min-width: 2.25rem;
		}
	}
</style>
