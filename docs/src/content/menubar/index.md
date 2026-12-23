---
title: Menubar
description: A row of menus like the menu bar of a desktop application, with arrow keys between the menus, hover to switch, typeahead, submenus, checkbox and radio items.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Vertical from './demos/vertical.svelte';
	import verticalSource from './demos/vertical.svelte?highlight';
	import api from './api.json';
</script>

# Menubar

`Menubar` is a row of menus, like the menu bar of a desktop application. The first press opens a menu. Then the arrow keys and the pointer go from one menu to the next one, and one menu stays open. It obeys the WAI-ARIA menubar pattern.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Menubar.Root` is the bar. Each `Menubar.Menu` is one menu, with a `Menubar.Trigger` and a `Menubar.Content`. Give the bar a name with `aria-label`.

```svelte
<script>
	import { Menubar } from '@human-kit/ui';
</script>

<Menubar.Root aria-label="Editor">
	<Menubar.Menu>
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Item onAction={create}>New file</Menubar.Item>
			<Menubar.SubmenuRoot>
				<Menubar.SubmenuTrigger>Share</Menubar.SubmenuTrigger>
				<Menubar.Content>
					<Menubar.Item onAction={copyLink}>Copy link</Menubar.Item>
				</Menubar.Content>
			</Menubar.SubmenuRoot>
			<Menubar.Separator />
			<Menubar.Item onAction={print}>Print</Menubar.Item>
		</Menubar.Content>
	</Menubar.Menu>
	<Menubar.Menu>
		<Menubar.Trigger>View</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.CheckboxItem bind:checked={wrap}>
				<Menubar.ItemIndicator />
				Word wrap
			</Menubar.CheckboxItem>
		</Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
```

## The parts in a panel

Each menu of the bar is a [Menu](/docs/menu). These parts are the same components as the parts of `Menu`, with the same props: `Item`, `CheckboxItem`, `RadioGroup`, `RadioItem`, `ItemIndicator`, `Separator`, `Group`, `GroupLabel`, `SubmenuRoot`, and `SubmenuTrigger`. Refer to the [Menu page](/docs/menu#api-reference) for their props.

Use `Menubar.Content` for the panel of a menu and for the panel of a submenu. It adds the arrow keys between the menus of the bar.

## Open state

The component holds the open state. To read it or to set it, give each `Menubar.Menu` a `value`, and use `bind:value` on `Menubar.Root`. The value is `null` when all of the menus are closed.

```svelte
<script>
	let open = $state(null);
</script>

<Menubar.Root aria-label="Editor" bind:value={open}>
	<Menubar.Menu value="file">...</Menubar.Menu>
	<Menubar.Menu value="edit">...</Menubar.Menu>
</Menubar.Root>
```

- `onChange` on the root runs before the open menu changes, with the value of the next one. A move from one menu to a different one is one call.
- `onOpenChange` on a `Menubar.Menu` runs before that menu opens or closes.

The two give the cause in `details.reason`, and `details.cancel()` stops the change. For a move between two open menus, the reason on the root is `hover`, `keyboard` or `trigger-press`. An open menu closes when the user goes back or forward in the browser, with the reason `history`.

## Vertical bar

Set `orientation="vertical"` for a bar at the side of the page. The `ArrowUp` key and the `ArrowDown` key go from one menu to the next one. The panels open at the side.

<Demo source={verticalSource}><Vertical /></Demo>

## When to use it

Use a menubar for the commands of an application, such as an editor. Do not use it for the links of a website. A menubar is one tab stop, and a screen reader changes to a different mode in it. For links, use a list of links in a `<nav>` element.

## Styles

- `Menubar.Trigger` shows `data-state` (`open` or `closed`), `data-hovered`, `data-pressed`, `data-focus-visible` and `data-disabled`.
- `Menubar.Content` shows `data-state`, `data-placement`, `data-starting-style` and `data-ending-style`, as `Menu.Content` does. It has the variables `--trigger-width`, `--available-height` and `--transform-origin`.
- `data-switching` and `data-instant` are on `Menubar.Content` after the user goes from one open menu to a different one.
- `Menubar.Root` shows `data-orientation`, and `data-state="open"` while a menu is open.

A user opens the menus many times. Show a panel with no enter motion, and let only the last one fade out. `data-instant` removes the motion between two menus:

```css
.panel {
	transition: opacity 100ms;
}
.panel[data-ending-style] {
	opacity: 0;
}
.panel[data-instant] {
	transition: none;
}
```

See [Motion](/docs/motion) for the times and for reduced motion.

## Keyboard

On the bar:

- `ArrowRight` and `ArrowLeft` move the focus to the next menu and to the previous one. With `loop={false}`, the focus stops at the ends.
- `Home` and `End` move the focus to the first menu and to the last one.
- `Enter`, `Space` and `ArrowDown` open the menu, with the focus on the first item. `ArrowUp` opens it with the focus on the last item.
- A character moves the focus to the next menu whose name starts with it.

In a panel:

- `ArrowRight` opens the submenu of the item. On an item without a submenu, it opens the next menu of the bar.
- `ArrowLeft` closes the submenu. In a panel that is not a submenu, it opens the previous menu of the bar.
- `Escape` closes the menu, and the focus goes back to the trigger. In a submenu, it closes only the submenu.
- `Tab` closes the menu and leaves the bar.

In a right-to-left page, `ArrowRight` and `ArrowLeft` change places, and the submenus open to the left. In a vertical bar, `ArrowRight` opens a menu, and `ArrowLeft` in its panel closes it. A menu of a vertical bar opens at the side of its trigger, or under it when the page has no room.

## Accessibility

- The root has `role="menubar"` and `aria-orientation`. Each trigger has `role="menuitem"`, `aria-haspopup="menu"` and `aria-expanded`. The trigger gives its panel its name.
- The bar is one tab stop. The tab stop is the last trigger that had the focus.
- The arrow keys go over a disabled menu.
- A press outside the menus closes the open menu, and does nothing more. A tap on a different trigger opens that menu with one tap.
- A text input in a panel keeps its arrow keys.

## API reference

<ApiReference api={api} />
