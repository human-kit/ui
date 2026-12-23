# Pagination

## Description

`Pagination` moves the user between the pages of a long list. The row always has the same number of places. The controls are buttons, or real links for pages from a server.

## Anatomy

- `Pagination.Root`
- `Pagination.First`
- `Pagination.Previous`
- `Pagination.List`
- `Pagination.Item`
- `Pagination.Next`
- `Pagination.Last`
- `Pagination.Status`

```svelte
<Pagination.Root bind:page count={20}>
	<Pagination.Previous>‹</Pagination.Previous>
	<Pagination.List>
		{#snippet children(place)}
			<Pagination.Item {place} />
		{/snippet}
	</Pagination.List>
	<Pagination.Next>›</Pagination.Next>
	<Pagination.Status />
</Pagination.Root>
```

## Usage guidelines

- Give `count`, or `total` with `pageSize`, or only `hasNext` when nobody knows the total.
- Give `href` when each page has an address. The page then comes from the address.
- Use `siblings={0}` on a phone: the row then has five places and two steps. Do not take the value from a media query in JavaScript. The server does not know the width, thus the row moves after the first paint.
- Give a different `aria-label` to each pagination when a page has two.
- Turn the icons of the steps in a page from right to left.

## Behavior

- The row has `5 + 2 * siblings` places when the pages do not all fit. A gap always hides two pages or more.
- `setPageSize` goes to the page that has the first item of the current one.
- A page after the last one becomes the last one, for example after a filter. With no items at all, the page does not change: the data can still be on its way.
- With `href`, the component does not change `page` and does not call `onPageChange`.

## Accessibility

- The root is a navigation landmark with a localized name. Each page has a name such as "Page 3".
- The current page has `aria-current="page"`. The gaps are hidden from a screen reader.
- A step at an end has `aria-disabled` and `tabindex="-1"`. It keeps the focus that it has.
- `Pagination.Status` is a polite live region.

## API reference

- `Pagination.Root`: `page?` (bindable), `defaultPage?`, `count?`, `total?`, `pageSize?` (bindable), `hasNext?`, `siblings?`, `href?`, `disabled?`, `onPageChange?`, `onPageSizeChange?`, `element?` (bindable)
- `Pagination.List`: `children?: Snippet<[place]>`, `element?` (bindable)
- `Pagination.Item`: `place`, `children?`, `element?` (bindable)
- `Pagination.First`, `Previous`, `Next`, `Last`: `disabled?`, `children?`, `element?` (bindable)
- `Pagination.Status`: `children?: Snippet<[pagination]>`, `element?` (bindable)
- `paginationRange(page, count, siblings?)`: the places, for a row of your own
