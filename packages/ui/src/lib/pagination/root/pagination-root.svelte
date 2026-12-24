<script lang="ts">
	import { untrack } from 'svelte';
	import { readable } from 'svelte/store';
	import { PAGINATION_LABEL, localize } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { paginationRange } from '../range.js';
	import type { PaginationRootProps } from '../types.js';
	import { setPaginationContext, type PaginationInternals } from './context.js';

	/**
	 * Pagination.Root — the pages of a long list. It is a `<nav>` landmark with a name.
	 *
	 * Give `count`, or `total` with `pageSize`, or only `hasNext` when nobody knows the total. With
	 * `href` the controls are links: they work with no JavaScript, and the page comes from the
	 * address.
	 */
	let {
		page: pageProp = $bindable(),
		defaultPage = 1,
		count: countProp,
		total,
		pageSize: pageSizeProp = $bindable(),
		hasNext: hasNextProp,
		siblings = 1,
		href,
		disabled = false,
		onPageChange,
		onPageSizeChange,
		children,
		'aria-label': ariaLabel,
		class: className,
		element = $bindable(),
		...props
	}: PaginationRootProps = $props();

	const keptPage = keptProp(
		() => [props.valueOf(), props],
		'page',
		() => pageProp,
		(next) => (pageProp = next)
	);
	const keptPageSize = keptProp(
		() => [props.valueOf(), props],
		'pageSize',
		() => pageSizeProp,
		(next) => (pageSizeProp = next)
	);

	const locale = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);

	let ownPage = $state(untrack(() => defaultPage));
	let ownPageSize = $state(10);
	const pageSize = $derived(keptPageSize.value ?? ownPageSize);
	const count = $derived(
		countProp ?? (total === undefined ? undefined : Math.ceil(total / Math.max(1, pageSize)))
	);
	// A page out of range shows the nearest one: the row stays correct while the data changes.
	const current = $derived(
		Math.max(1, Math.min(keptPage.value ?? ownPage, Math.max(1, count ?? Infinity)))
	);
	const places = $derived(
		count === undefined ? [] : paginationRange(current, count, Math.max(0, siblings))
	);
	const from = $derived(total === 0 ? 0 : (current - 1) * pageSize + 1);

	function write(next: number) {
		ownPage = next;
		keptPage.value = next;
		onPageChange?.(next);
	}

	const context: PaginationInternals = {
		get page() {
			return current;
		},
		get count() {
			return count;
		},
		get pageSize() {
			return pageSize;
		},
		get total() {
			return total;
		},
		get from() {
			return from;
		},
		get to() {
			return Math.min(current * pageSize, total ?? Infinity);
		},
		get places() {
			return places;
		},
		get hasPrevious() {
			return current > 1;
		},
		get hasNext() {
			return count === undefined ? (hasNextProp ?? true) : current < count;
		},
		get href() {
			return href;
		},
		get disabled() {
			return disabled;
		},
		setPage(next) {
			const target = Math.max(1, Math.min(Math.floor(next), Math.max(1, count ?? Infinity)));
			if (target !== current) write(target);
		},
		setPageSize(next) {
			if (next === pageSize || !(next > 0)) return;
			const target = Math.floor(((current - 1) * pageSize) / next) + 1;
			ownPageSize = next;
			keptPageSize.value = next;
			onPageSizeChange?.(next);
			if (target !== current) write(target);
		},
		text(table, values = {}) {
			return Object.entries(values).reduce(
				(text, [name, value]) => text.replace(`{${name}}`, context.number(value ?? 0)),
				localize($locale, table)
			);
		},
		number: (value) => value.toLocaleString($locale ?? 'en')
	};
	setPaginationContext(context);

	// The list became shorter, for example after a filter: the page of the consumer follows, or it
	// would ask for rows that are not there. With no pages at all, the data can still be on its way.
	$effect(() => {
		if (href || !count || (keptPage.value ?? ownPage) <= count) return;
		untrack(() => write(current));
	});
</script>

<nav
	{...props}
	bind:this={element}
	class={className}
	aria-label={ariaLabel ?? (props['aria-labelledby'] ? undefined : context.text(PAGINATION_LABEL))}
	data-pagination-root="true"
	data-disabled={disabled || undefined}
>
	{@render children?.(context)}
</nav>
