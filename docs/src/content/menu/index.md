---
title: Menu
description: An accessible dropdown / action menu with arrow-key navigation, typeahead, groups, separators, submenus, and a context-menu trigger.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Groups from './demos/groups.svelte';
	import groupsSource from './demos/groups.svelte?highlight';
	import Submenu from './demos/submenu.svelte';
	import submenuSource from './demos/submenu.svelte?highlight';
	import SearchableSubmenu from './demos/searchable-submenu.svelte';
	import searchableSubmenuSource from './demos/searchable-submenu.svelte?highlight';
	import Checkable from './demos/checkable.svelte';
	import checkableSource from './demos/checkable.svelte?highlight';
	import Context from './demos/context.svelte';
	import contextSource from './demos/context.svelte?highlight';
	import ActionSheet from './demos/action-sheet.svelte';
	import actionSheetSource from './demos/action-sheet.svelte?highlight';
	import api from './api.json';
</script>

# Menu

This is an accessible menu of actions that opens against a trigger. It obeys the WAI-ARIA menu button pattern: the panel has `role="menu"` and its children have `role="menuitem"`. The arrow keys and the typeahead move the focus, and a menu can contain a submenu.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Menu.Root` shares the open state and the reference to the trigger. `Menu.Content` makes the `role="menu"` panel in a portal, at a position against the trigger. The default placement is `bottom-start`. Each item accepts an `onAction` function, and you can disable an item.

```svelte
<script>
	import { Menu } from '@human-kit/ui';
</script>

<Menu.Root>
	<Menu.Trigger>Options</Menu.Trigger>
	<Menu.Content>
		<Menu.Item onAction={edit}>Edit</Menu.Item>
		<Menu.Item disabled>Duplicate</Menu.Item>
		<Menu.Separator />
		<Menu.Group>
			<Menu.GroupLabel>Share</Menu.GroupLabel>
			<Menu.Item onAction={copyLink}>Copy link</Menu.Item>
		</Menu.Group>
	</Menu.Content>
</Menu.Root>
```

## Groups and separators

Put the items that go together in a `Menu.Group` with a `Menu.GroupLabel`. The group has `role="group"`, and the label gives it its name. Use `Menu.Separator` to divide the sections.

<Demo source={groupsSource}><Groups /></Demo>

## Checkbox and radio items

Use `Menu.CheckboxItem` for a setting that the user turns on or off. Use `Menu.RadioGroup` with `Menu.RadioItem` parts for a set of choices where one choice is checked. The items use the same keyboard, typeahead, and submenu operation as `Menu.Item`.

<Demo source={checkableSource}><Checkable /></Demo>

```svelte
<script>
	import { Menu } from '@human-kit/ui';

	let sort = $state('name');
	let showGrid = $state(true);
</script>

<Menu.Root>
	<Menu.Trigger>View</Menu.Trigger>
	<Menu.Content>
		<Menu.CheckboxItem bind:checked={showGrid}>
			<Menu.ItemIndicator />
			Show grid
		</Menu.CheckboxItem>
		<Menu.Separator />
		<Menu.RadioGroup bind:value={sort}>
			<Menu.GroupLabel>Sort by</Menu.GroupLabel>
			<Menu.RadioItem value="name"><Menu.ItemIndicator />Name</Menu.RadioItem>
			<Menu.RadioItem value="date"><Menu.ItemIndicator />Date</Menu.RadioItem>
		</Menu.RadioGroup>
	</Menu.Content>
</Menu.Root>
```

The state of each item is controlled in one of two ways:

- Bind it with `bind:checked` on a `Menu.CheckboxItem`, or with `bind:value` on a `Menu.RadioGroup`.
- Give only `defaultChecked` or `defaultValue`. Then the component holds the state, and `onCheckedChange` or `onValueChange` tells you each change.

The menu closes after a selection as follows:

- A `Menu.CheckboxItem` keeps the menu open. Thus the user can set more than one item. Set `closeOnSelect` on the item to close the menu.
- A `Menu.RadioItem` uses the `closeOnSelect` value of `Menu.Root`. The default closes the menu.
- Set `closeOnSelect` on a `Menu.RadioGroup` to change the value for all of its items. An item can replace the value of its group.

To show the state, use the data attributes or `Menu.ItemIndicator`:

- A checkable item sets `aria-checked`, `data-state` (`checked` or `unchecked`), and `data-checked` while it is checked.
- `Menu.ItemIndicator` is in the DOM only while its item is checked. The default content is a check mark. Give `children` to show a different mark, and `forceMount` to keep the element in the DOM for each state.

## Submenus

Put a `Menu.SubmenuRoot` in the menu. It contains a `Menu.SubmenuTrigger` and its own `Menu.Content`. The default placement is `right-start`. A submenu uses a safe triangle for the pointer. While the pointer moves at an angle to the open submenu, the items that the pointer goes over do not close it.

The first row of the submenu is on the same line as its trigger. The padding and the border of the panel do not change that. If you set `offset`, the edge of the panel is on that line.

When no side of the trigger has room, for example on a phone, the submenu opens under the trigger, or above it. The trigger stays in view, and a tap on it closes the submenu. If you set `placement`, the submenu stays at the side.

<Demo source={submenuSource}><Submenu /></Demo>

## Searchable submenu

A long list of choices, for example a list of banks, can go in a submenu as an `Autocomplete`. Put the `Autocomplete.Root` in the `Menu.Content` in place of the menu items.

- When the submenu opens, the focus goes to `Autocomplete.Input`. The user can type at once to filter the options. The typeahead of the menu does not get the characters.
- The `ArrowDown` key and the `ArrowUp` key move through the options from the input. The `Enter` key selects the highlighted option.
- A click or the `Enter` key on an option closes all of the menus, as a `Menu.RadioItem` does. The focus goes back to the menu trigger. To keep the menu open, set `closeOnSelect={false}` on `Autocomplete.List`. A list with `selectionMode="multiple"` keeps the menu open by default.
- In the input, the `ArrowLeft` key moves the caret. When the input is empty, `ArrowLeft` closes the submenu. The first `Escape` key clears the text, and the next `Escape` key closes the submenu.
- The `Autocomplete` has its own padding. Remove the padding of this `Menu.Content`, so that the panel does not have two layers of padding.

The same rules apply to a `ListBox` in a `Menu.Content`: the focus goes to the list, and a pick closes the menu. A `Select` or a `ComboBox` in a menu is a field. A pick in it closes only its own list, not the menu.

<Demo source={searchableSubmenuSource}><SearchableSubmenu /></Demo>

## Context menu

Use `Menu.ContextTrigger` in place of `Menu.Trigger` to open the menu from a surface, not from a button. All of the parts below the trigger stay the same: the items, the groups, the submenus, and the keyboard operation.

<Demo source={contextSource}><Context /></Demo>

`Menu.ContextTrigger` makes a plain element, not a button. Thus it can contain any content. It opens in three ways, and the position of the panel is different in each way:

- **A right click** — at the pointer, against it. For a context menu, `Menu.Content` makes its default `offset` `0`, and the panel opens down and to the right, like a native menu. A second right click moves the open menu to the new position. It does not close the menu and open it again.
- **A long press** with a finger or a pen — at the finger. This is how the menu opens on a telephone, where the `contextmenu` event is not dependable. The surface sets `-webkit-touch-callout: none; user-select: none` in its style attribute. Thus iOS shows the menu and not the text callout. To stop this, set `preventTouchCallout={false}`. To stop the long press, set `longPress={false}`.
- **The `Shift+F10` keys or the `ContextMenu` key** — against the surface, with the focus on the first item. There is no pointer. If the menu opened at the last position of the pointer, the panel would go to a position that the keyboard user did not select.

A surface can contain a different surface, for example a folder that contains files. Then only the menu of the inner surface opens.

A left press at any position, and also on the surface, closes the menu. This is the behavior of a native menu. After a long press, the phone sends mouse events for the same finger. The surface ignores them, thus they do not close the menu that the long press opened.

In a list where each row has the same menu, give each row its own `Menu.Root`. The state belongs to the root. Thus the menu belongs to the row that the user clicked.

## Menu inside a Drawer as an action sheet

On a telephone, a menu is frequently a sheet at the bottom of the screen. Put `Menu.Content` in a `Drawer.Content`, and set `positioning={false}`. Then the panel stays in the drawer: it has no position style, no portal and no scroll lock. Give `Menu.Root` and `Drawer.Root` the same `bind:open` value.

<Demo source={actionSheetSource}><ActionSheet /></Demo>

- The drawer holds the focus trap. The menu does not add a second trap. `Tab` moves the focus to the next control in the drawer, and the menu stays open.
- When the menu opens, it puts the focus on the menu or on an item. The focus trap of the drawer does not move it again.
- The `Escape` key closes the menu, and the shared value closes the drawer. Then the focus goes back to the trigger. An item and a press outside the drawer do the same.
- A press in the drawer, outside the menu, does not close the menu. Thus the user can drag the sheet.
- When the menu and the drawer close together, the items stay until the drawer has left. They do not need an exit of their own.
- The arrow keys, the typeahead and the submenus operate as in a usual menu. A submenu opens at a position against its trigger.
- `Popover.Content` has the same `positioning` prop, for a popover that becomes a bottom sheet.

## Usage guidelines

- Use `Menu.Root` to share the open state and the reference to the trigger. Put `Menu.Trigger` and `Menu.Content` in it.
- Use `Menu.Item` for an action. Give it an `onAction` function. You can also give it `disabled`, `closeOnSelect`, or `textValue` for the typeahead.
- The `closeOnSelect` prop controls the menu after the user activates an item. Set it on `Menu.Root`, or on one `Menu.Item`. The default is `true`, and the menu closes. A `Menu.CheckboxItem` keeps the menu open by default.
- Use `Menu.CheckboxItem` for a setting that the user turns on or off. Use `Menu.RadioGroup` and `Menu.RadioItem` for one choice from a set.
- The `loop` prop moves the focus from the last item to the first item. The default is `true`. The `typeahead` prop moves the focus to an item by the text that the user types. The default is `true`.
- Put the items that go together in a `Menu.Group` with a `Menu.GroupLabel`. Use `Menu.Separator` to divide the sections.
- The `onOpenChange(open, details)` function reports the cause of the change in `details.reason`. Call `details.cancel()` to stop the change.

## Accessibility

- `Menu.Trigger` is a button with `aria-haspopup="menu"` and `aria-expanded`. The `ArrowDown` key, the `Enter` key, and the `Space` key open the menu and move the focus to the first item. The `ArrowUp` key opens the menu and moves the focus to the last item. A press with a mouse, a finger or a pen moves the focus to the menu, and no item is highlighted. Then the `ArrowDown` key goes to the first item, and the `ArrowUp` key goes to the last item.
- `Menu.Content` has `role="menu"`, and each item has `role="menuitem"`. A `Menu.CheckboxItem` has `role="menuitemcheckbox"`, and a `Menu.RadioItem` has `role="menuitemradio"`. Both set `aria-checked`. A `Menu.RadioGroup` has `role="group"`, and a `Menu.GroupLabel` in it gives the group its name.
- The trigger gives the panel its name, and a submenu trigger gives the name of its submenu. Set `aria-label` on `Menu.Content` to give a different name. Do this for a context menu, because its surface gives no name.
- The arrow keys move the focus. The typeahead moves the focus to an item by the text that the user types.
- A pointer at rest does not move the highlight when a menu opens under it, or when the keyboard scrolls the menu. The next move or press of the pointer gives the highlight to the item under it.
- The `Enter` key and the `Space` key toggle a `Menu.CheckboxItem` and check a `Menu.RadioItem`.
- The `Escape` key closes the top menu and moves the focus back to its trigger. The `Tab` key and an interaction outside the menu close all of the menus.
- A press outside the menu closes it and does nothing more. The press does not activate the element under it, for example a link on a card. This is true for a mouse, a touch, and a pen. A press in a parent menu closes only the submenu, and it activates the item that it hits.
- In a submenu, the `ArrowLeft` key closes that submenu only. In a text input that contains text, `ArrowLeft` moves the caret and does not close the submenu. On a submenu trigger, the `ArrowRight` key opens the submenu.
- From right to left, the submenus open to the left, and the two arrow keys change places. The panel gets the direction of its trigger, also when only a part of the page is from right to left.
- A `Menu.Content` that contains the input of an `Autocomplete` or a `ComboBox` moves the focus to that input when it opens. A `Menu.Content` that contains no menu items moves the focus to its first focusable element, for example the option of a `ListBox`.
- By default, `Menu.ContextTrigger` is a tab stop (`tabindex={0}`). Thus a keyboard user can go to it and push `Shift+F10`. Set `tabindex={-1}` when the trigger is in a component that already controls the focus with a roving tabindex, for example a table or a tree.
- The surface has `aria-keyshortcuts="Shift+F10"` and no more. The `aria-haspopup` and `aria-expanded` properties are not global ARIA properties, thus they are not valid on a generic element. This is a true limit. **A context menu must never be the only route to an action.** Give the same `Menu.Root` a `Menu.Trigger` that the user sees, or put the same actions in a different part of the page.

## API reference

<ApiReference api={api} />
