---
title: Pagination
description: Accessible pagination for Svelte. A row of pages that does not move, buttons or real links for server pages, a page size, and a total that can be unknown.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import TableDemo from './demos/table.svelte';
	import tableSource from './demos/table.svelte?highlight';
	import api from './api.json';
</script>

# Pagination

`Pagination` moves the user between the pages of a long list. The row always has the same number of places, thus the buttons do not move under the pointer.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script>
	import { Pagination } from '@human-kit/ui';

	let page = $state(1);
</script>

<Pagination.Root bind:page count={20}>
	<Pagination.Previous>‹</Pagination.Previous>
	<Pagination.List>
		{#snippet children(place)}
			<Pagination.Item {place} class="page" />
		{/snippet}
	</Pagination.List>
	<Pagination.Next>›</Pagination.Next>
	<Pagination.Status />
</Pagination.Root>
```

- `Pagination.Root` is a `<nav>`. It holds the current page.
- `Pagination.List` draws the places: page numbers, and gaps.
- `Pagination.Item` is one place. It is a button, a link or a gap.
- `Pagination.First`, `Previous`, `Next` and `Last` go one step, or to an end.
- `Pagination.Status` says "Page 2 of 20".

`siblings` sets how many pages show on each side of the current one. The row then has `5 + 2 * siblings` places. Use 0 on a phone. The server does not know the width of the screen. Thus, with a value from a media query in JavaScript, the row moves after the first paint. Use one value that fits all of your screens.

## Links

Give `href` to make links in place of buttons. The page then comes from your address, and the links work without JavaScript. Search engines can follow them.

```svelte
<script>
	import { page } from '$app/state';
	import { Pagination } from '@human-kit/ui';

	let { data } = $props();
	const current = $derived(Number(page.url.searchParams.get('page') ?? 1));
</script>

<Pagination.Root page={current} count={data.pages} href={(n) => `?page=${n}`}>
	…
</Pagination.Root>
```

A link does not change `page` and does not call `onPageChange`. The navigation gives the new `page`.

## With a table

Give the number of items in `total` and the size of a page in `pageSize`. Then cut your rows for the [Table](/docs/table) or the [DataGrid](/docs/datagrid).

<Demo source={tableSource}><TableDemo /></Demo>

`setPageSize` keeps the first row of the page in view. When a filter makes the list shorter than the current page, the page goes to the last one.

The last page can have fewer rows. Keep the height of a full page, as in the demo: the steps then stay under the pointer.

## An unknown total

When you do not know how many pages there are, give only `hasNext`. The list and the last button have nothing to show. `Previous` and `Next` work, and the status says "Page 2".

```svelte
<Pagination.Root bind:page hasNext={data.hasNext}>
	<Pagination.Previous>Previous</Pagination.Previous>
	<Pagination.Status />
	<Pagination.Next>Next</Pagination.Next>
</Pagination.Root>
```

## Accessibility

- The root is a navigation landmark with a name. Give a different `aria-label` to each one when a page has two.
- Each page has a name such as "Page 3". The current one has `aria-current="page"`. The gaps are not read.
- The names are in the language of the `LocaleProvider`.
- At an end, the step stays in its place with `aria-disabled`, and it keeps the focus. A `Tab` does not stop on it.
- The focus stays on the page that the user pressed, also when the row changes.
- `Pagination.Status` is a polite live region. It tells a screen reader user where a step brought them.
- Icons for the steps must turn in a page from right to left.

## API reference

<ApiReference api={api} />
