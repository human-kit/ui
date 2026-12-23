---
title: NavigationMenu
description: The navigation of a site with links and panels of links, hover intent with a safe area, one shared viewport that animates between the panels, and links in the server HTML.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Panels from './demos/panels.svelte';
	import panelsSource from './demos/panels.svelte?highlight';
	import Vertical from './demos/vertical.svelte';
	import verticalSource from './demos/vertical.svelte?highlight';
	import Nested from './demos/nested.svelte';
	import nestedSource from './demos/nested.svelte?highlight';
	import api from './api.json';
</script>

# NavigationMenu

`NavigationMenu` is the navigation of a site: a list of links, and buttons that open panels of links. The pointer, a press, a tap or a key opens a panel.

<Demo source={heroSource}><Hero /></Demo>

It is a `<nav>` element with a list, and not a menu of commands. Each link stays a link for a screen reader. For the commands of an application, use a [Menu](/docs/menu).

## Anatomy

`NavigationMenu.List` holds the items. An item has a `NavigationMenu.Link`, or a `NavigationMenu.Trigger` and a `NavigationMenu.Content`. The `NavigationMenu.Viewport` and the `NavigationMenu.Indicator` are optional.

```svelte
<script>
	import { page } from '$app/state';
	import { NavigationMenu } from '@human-kit/ui';
</script>

<NavigationMenu.Root aria-label="Main">
	<NavigationMenu.List>
		<NavigationMenu.Item>
			<NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
			<NavigationMenu.Content>
				<NavigationMenu.Link href="/phones">Phones</NavigationMenu.Link>
				<NavigationMenu.Link href="/laptops">Laptops</NavigationMenu.Link>
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Link href="/pricing" active={page.url.pathname === '/pricing'}>
				Pricing
			</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
	<NavigationMenu.Indicator />
	<NavigationMenu.Viewport />
</NavigationMenu.Root>
```

## One viewport for all of the panels

With a `NavigationMenu.Viewport`, the open panel is in one box. The box takes the size of the panel, and it goes under the trigger. When a different panel opens, the box stays and only its `left`, `top`, `width` and `height` change.

In the demo above, the box goes to its new place at once, and the new panel fades in. This is the best motion for a small screen. To move the box from one panel to the next, add a CSS transition:

```css
.viewport {
	transition:
		left 0.25s,
		top 0.25s,
		width 0.25s,
		height 0.25s;
}
```

The box does not move when the menu opens, because it starts with no size. The panels have `data-switching` after the user goes from one open panel to a different one. They also have `data-activation-direction` for a slide in the direction of the move.

A slide is relative to the box. When the box moves in the same direction, the slide is hard to see. Use it with a box that stays in one place.

Set `anchor="list"` to keep the box in one place. Put the root in an element with `position: relative` when the page scrolls below a sticky header.

## Panels under each trigger

Without a viewport, each panel goes under its own trigger. The `NavigationMenu.Indicator` follows the trigger of the open panel.

<Demo source={panelsSource}><Panels /></Demo>

## Vertical menu

Set `orientation="vertical"` for a menu at the side of the page. The panels open at the side, and the arrow keys change. With `anchor="list"` on the viewport, all the panels start at the top of the list.

<Demo source={verticalSource}><Vertical /></Demo>

## Two levels

Put a `NavigationMenu.Root` in a panel for a second level. It is a `<div>` there, because the page needs only one landmark. With `positioning={false}`, a panel stays where you write it. Cancel the close in `onChange` to keep one section open.

<Demo source={nestedSource}><Nested /></Demo>

## Links in the server HTML

The closed panels stay in the page. They are `hidden`, thus no reader and no key finds them. But a search engine finds the links in the HTML of the server, and the first open is fast.

When there is no JavaScript, a trigger opens nothing. CSS can then show the panels:

```css
@media (scripting: none) {
	[data-navigation-menu-item]:is(:hover, :focus-within) > [data-navigation-menu-content] {
		display: block !important;
		position: absolute;
	}
}
```

With Tailwind CSS, put this rule in `@layer base`, because the reset for `hidden` is there.

Set `forceMount={false}` on a panel with much content, such as images. That panel is in the page only while it is open.

## Open state

The component holds the open state. To read it or to set it, give each item a `value`, and use `bind:value` on the root. The value is `null` when all of the panels are closed.

`onChange` runs before each change. `details.reason` is the cause: `trigger-press`, `hover`, `hover-out`, `link-press`, `outside-press`, `escape-key`, `focus-out` or `history`. The last one is for a user who goes back or forward in the browser. Call `details.cancel()` to stop the change.

## Pointer and touch

- The first panel opens after `delay`. The next panels open at once.
- The pointer has a safe area on its way to the open panel. It can go over a different trigger there, and the panel stays.
- A press on a trigger keeps the panel open when the pointer leaves. The next press closes it.
- A touch has no hover. A tap opens the panel, and the next tap closes it.
- Set `openOnHover={false}` for a menu that opens only with a press.

## Keyboard

- `Tab` goes from a trigger to its open panel, and then to the next entry of the list.
- `Enter` and `Space` open and close the panel of a trigger.
- `ArrowRight`, `ArrowLeft`, `Home` and `End` move the focus in the list.
- `ArrowDown` on a trigger opens its panel, with the focus on the first link.
- In a panel, the arrow keys move the focus between the links. `ArrowUp` on the first link goes back to the trigger.
- `Escape` closes the panel.

In a right-to-left page, `ArrowRight` and `ArrowLeft` change places. In a vertical menu, `ArrowUp` and `ArrowDown` move the focus in the list, and `ArrowRight` opens a panel.

## Accessibility

- The trigger has `aria-expanded`, and `aria-controls` while its panel is open.
- The active link has `aria-current="page"`.
- The panel closes when the focus leaves the menu.
- Give the root a name with `aria-label` when the page has more than one `<nav>`.

## API reference

<ApiReference api={api} />
