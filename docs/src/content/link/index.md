---
title: Link
description: A real anchor with the hover, press and keyboard focus states of the library, a disabled state that a screen reader knows, external links, the current page, and SvelteKit client navigation.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import NoAddress from './demos/no-address.svelte';
	import noAddressSource from './demos/no-address.svelte?highlight';
	import api from './api.json';
</script>

# Link

`Link` is an `<a>` with the hover, press and focus states of the library. The browser does all that it does with an anchor, such as a new tab or a copy of the address. The link works before the page hydrates.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Link.Root` is one element: the anchor.

```svelte
<script>
	import { Link } from '@human-kit/ui';
</script>

<Link.Root href="/orders">Orders</Link.Root>
```

## States

The anchor gets `data-hovered`, `data-pressed`, `data-focused` and `data-focus-visible`. A touch does not leave a hover behind. The focus ring attribute comes only when the user moves with the keyboard. `Space` scrolls the page, as with any link, thus it does not press the link.

The children can be a snippet with one argument, which gets the same states.

```svelte
<Link.Root href="/orders">
	{#snippet children({ hovered })}
		Orders {hovered ? '→' : ''}
	{/snippet}
</Link.Root>
```

## Current page

Set `current` on the link to the page where the user is. The anchor gets `aria-current="page"` and `data-current`. For another kind of place, give its name: `step`, `location`, `date` or `time`.

With SvelteKit, compare the address with `page.url.pathname`, as in the example.

## Disabled

Set `disabled` when the user cannot go to the page now. The anchor has no `href`, and it gets `role="link"` and `aria-disabled="true"`. A screen reader then says that it is a link, and that it is not available. The link has no tab stop, and it does not call `onclick`.

A link that turns off while it has the focus keeps the focus until the user leaves. The user then does not lose the place in the page.

Say why the link is not available, in a text near it.

## External links

Set `external` for another site. The link opens in a new tab, with `rel="external noopener"`. Your own `target` and `rel` replace these values. Add `noreferrer` to your `rel` to hide the address of your page from the other site.

Tell the user that a new tab opens. The first example uses an icon, and a text for the screen reader.

## Without an address

Without `href`, the anchor gets `role="link"` and a tab stop. A click and `Enter` call `onclick`. Use it when only your code knows where to go. A link with an address is better: the user can open it in a new tab.

<Demo source={noAddressSource}><NoAddress /></Demo>

## SvelteKit

The element is an anchor, thus SvelteKit gives it client navigation and preload. The `data-sveltekit-*` attributes go to the anchor.

```svelte
<Link.Root href="/orders" data-sveltekit-preload-data="tap" data-sveltekit-noscroll>
	Orders
</Link.Root>
```

## Usage guidelines

- Use a link to go to a place. Use [Button](/docs/button) for an action.
- Give the link a text that has a meaning alone, such as "Orders". Do not use "click here".
- A color alone does not mark a link in a paragraph. Add an underline.
- Use [Breadcrumbs](/docs/breadcrumbs) for the path to a page.

## Accessibility

- With an `href`, the element is a native link with no role and no `tabindex` of its own.
- A disabled link has `role="link"` with `aria-disabled="true"`.
- `current` sets `aria-current`.
- `Enter` starts the link. The browser does it for a link with an address, and the component does it for a link without one.
- The focus ring follows the keyboard. Style it with `data-focus-visible`.

## API reference

<ApiReference api={api} />
