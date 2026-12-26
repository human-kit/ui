<script lang="ts">
	import { tick } from 'svelte';
	import { readable } from 'svelte/store';
	import { BREADCRUMBS_LABEL, localize } from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import type { BreadcrumbsRootProps } from '../types.js';
	import { setBreadcrumbsContext, type BreadcrumbsContext } from './context.js';
	import { browser } from '../../internal/environment.js';
	import { renderTwice } from '../../primitives/render-twice.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Breadcrumbs.Root — the trail of pages above the one the user is on.
	 *
	 * It is a `<nav>` landmark named "Breadcrumb", in the locale of `LocaleProvider`: a screen
	 * reader user finds it in the list of landmarks, apart from the main navigation. Put a
	 * `Breadcrumbs.List` in it.
	 *
	 * `maxItems` folds the middle of a long trail: the first item and the last `maxItems - 1`
	 * stay in view, and a `Breadcrumbs.Ellipsis` in the list stands for the rest until a press
	 * unfolds them.
	 */
	let {
		children,
		class: className = '',
		'aria-label': ariaLabelProp,
		maxItems,
		expanded: expandedProp = $bindable(false),
		onExpandedChange,
		element = $bindable(),
		...restProps
	}: BreadcrumbsRootProps = $props();

	const keptExpanded = keptProp(
		() => [restProps.valueOf(), restProps],
		'expanded',
		() => expandedProp,
		(next) => (expandedProp = next)
	);

	const localeContext = useLocaleContextOptional();
	const emptyLocaleStore = readable<string | undefined>(undefined);
	const localeStore = localeContext?.locale ?? emptyLocaleStore;
	const ariaLabel = $derived(ariaLabelProp ?? localize($localeStore, BREADCRUMBS_LABEL));

	let navRef: HTMLElement | null = $state(null);
	let ids = $state<string[]>([]);

	// Fewer than two in view would hide the current page, or the root of the site.
	const limit = $derived(maxItems === undefined ? Infinity : Math.max(2, Math.floor(maxItems)));
	// The count on the server, once the items of the first render told it (see `renderTwice`).
	let serverCount = 0;
	// Getters, not deriveds: the server would keep the value from before the items.
	const trail = {
		get count() {
			return serverCount || ids.length;
		},
		get collapsed() {
			return !keptExpanded.value && this.count > limit;
		},
		// The folded middle: after the first item, before the last `limit - 1`.
		get hiddenCount() {
			return this.collapsed ? this.count - limit : 0;
		}
	};

	async function expand() {
		if (keptExpanded.value) return;
		keptExpanded.value = true;
		onExpandedChange?.(true);
		// The button that had the focus is gone: the first page that came into view takes it.
		await tick();
		const items = Array.from(
			navRef?.querySelectorAll<HTMLElement>('[data-breadcrumbs-item]') ?? []
		).slice(1);
		for (const item of items) {
			const target = item.querySelector<HTMLElement>('a[href], button, [tabindex]');
			if (target) {
				target.focus();
				return;
			}
		}
	}

	const context: BreadcrumbsContext = {
		get count() {
			return trail.count;
		},
		get maxItems() {
			return limit;
		},
		get collapsed() {
			return trail.collapsed;
		},
		get hiddenCount() {
			return trail.hiddenCount;
		},
		register(id) {
			ids = [...ids, id];
			return () => {
				ids = ids.filter((candidate) => candidate !== id);
			};
		},
		isHidden(id) {
			const index = ids.indexOf(id);
			return index > 0 && index <= trail.hiddenCount;
		},
		expand
	};

	setBreadcrumbsContext(context);

	$effect(() => {
		element = navRef;
		return () => {
			element = null;
		};
	});

	// The items come after the root and the ellipsis: the server folds the trail in a second render.
	const render = browser
		? nav
		: renderTwice(nav, () => {
				serverCount = ids.length;
				ids = [];
				return trail.collapsed;
			});
</script>

{#snippet nav()}
	<nav
		{...restProps}
		bind:this={navRef}
		aria-label={ariaLabel}
		class={className}
		data-breadcrumbs-root="true"
		data-collapsed={trail.collapsed || undefined}
	>
		{@render children?.()}
	</nav>
{/snippet}

{@render render()}
