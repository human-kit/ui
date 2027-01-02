# Menu

## Description

`Menu` renders an accessible dropdown / action menu anchored to a trigger. It follows the
WAI-ARIA menu button pattern: `role="menu"` content with `role="menuitem"` children, arrow-key
navigation, typeahead, and submenu support. It is built on the same floating / portal / presence
primitives as `Popover`.

## Usage guidelines

- Use `Menu.Root` to share open state and the trigger reference.
- Use `Menu.Trigger` as the opener button. `ArrowDown`/`Enter`/`Space` open the menu and focus the
  first item; `ArrowUp` opens and focuses the last item.
- Use `Menu.ContextTrigger` in place of `Menu.Trigger` to open the menu from a surface, and not from a button. It opens from a right click, a long press, the `Shift+F10` keys, or the `ContextMenu` key.
- Use `Menu.Content` inside `Menu.Root`. It renders the `role="menu"` panel in a portal and
  positions it against the trigger (default placement `bottom-start`). Set `positioning={false}` to
  render the panel in place, for example as an action sheet in a `Drawer.Content`. When the menu and
  the drawer close together, the panel stays until the drawer has left.
- Use `Menu.Item` for actions. Provide `onAction`, and optionally `disabled`, `closeOnSelect`, or
  `textValue` (for typeahead).
- Use `Menu.CheckboxItem` for a setting that the user turns on or off. Use `Menu.RadioGroup` with
  `Menu.RadioItem` parts for one choice from a set. Put a `Menu.ItemIndicator` in the item to show
  the mark of a checked item.
- Group related items with `Menu.Group` + `Menu.GroupLabel`, and divide sections with
  `Menu.Separator`.
- Nest a `Menu.SubmenuRoot` containing a `Menu.SubmenuTrigger` and its own `Menu.Content` to build
  submenus (default placement `right-start`). The first row of the submenu is on the line of its
  trigger. An explicit `offset` puts the edge of the panel there.
- When no side of the trigger has room, the submenu opens under the trigger, or above it. A tap on
  the trigger closes it. An explicit `placement` keeps the submenu at the side.

## Behaviour

- `closeOnSelect` (on `Menu.Root`, overridable per `Menu.Item`) controls whether activating an item
  closes the menu. Default `true`.
- A `Menu.CheckboxItem` keeps the menu open by default. A `Menu.RadioItem` uses the `closeOnSelect`
  value of its `Menu.RadioGroup`, and then the value of `Menu.Root`. Each item can replace the value.
- `loop` (default `true`) wraps arrow navigation; `typeahead` (default `true`) focuses items by
  typed text.
- Escape closes the current (topmost) menu and returns focus to its trigger. `Tab` and outside
  interaction close the whole menu chain. Within a submenu, `ArrowLeft` closes just that level.
- From right to left, the submenus open to the left, and `ArrowLeft` and `ArrowRight` change places.
  The panel gets the direction of its trigger.
- A `Menu.Content` can hold a list in place of menu items: an `Autocomplete` (a searchable menu) or
  a `ListBox`. When the panel opens, the focus goes to the input of an `Autocomplete` or a
  `ComboBox` in it. A panel without menu items gives the focus to its first focusable element. A
  pick in the list closes the whole chain and returns the focus to the trigger, as a
  `Menu.RadioItem` does. Set `closeOnSelect={false}` on the list to keep the menu open. A multiple
  selection keeps it open by default. In a text input that contains text, `ArrowLeft` moves the
  caret and does not close the submenu.
- A submenu uses a safe triangle for the pointer. While the pointer moves at an angle to the open submenu, the items that the pointer goes over do not close it. Thus the user gets to the submenu, and the submenu stays open. The submenu closes when the pointer stops on an item. It also closes when the pointer moves away from it two times in sequence. Touch and pen do not use the triangle.
- A pointer at rest does not move the highlight. This is the rule when a menu opens under it, and when the keyboard scrolls the menu. The next move or press of the pointer gives the highlight to the item under it.

## Context menus

`Menu.ContextTrigger` is a surface, not a button: it renders a plain element so it can wrap
arbitrary — sometimes interactive — content. It opens the menu three ways, and each anchors the
panel differently:

- A right click puts the menu at the pointer, against it. For a context menu, `Menu.Content` makes its default `offset` `0`. The panel opens down and to the right, like a native menu. Right
  clicking again re-anchors the open menu instead of closing and reopening it.
- **Long press** on touch or pen — anchored at the finger. It is what makes the menu reachable at
  all on a phone, where `contextmenu` is unreliable. The action stops the `click` event and the `contextmenu` event of the same gesture. The surface also sets `-webkit-touch-callout: none; user-select: none` in its style attribute. Thus iOS shows the menu and not the text callout. Turn either off with `longPress={false}` / `preventTouchCallout={false}`.
- **`Shift+F10` or the `ContextMenu` key** — anchored to the surface itself, with the first item
  focused. There is no pointer involved, so reusing the last cursor position would put the panel
  somewhere the keyboard user never pointed at.

A left press anywhere — including on the surface itself — dismisses it, like a native menu.

### Accessibility

By default, the surface is a tab stop (`tabindex={0}`), thus a keyboard user can go to it. Give `tabindex={-1}` when the surface is in a component that already controls the focus with a roving tabindex, for example a table or a tree.

It carries `aria-keyshortcuts="Shift+F10"` and nothing else. `aria-haspopup` and `aria-expanded`
are **not** global ARIA properties: on a generic element they would be invalid, so the component
does not claim them. That is a real limit, not an oversight — **a context menu must never be the
only route to an action.** Give the same `Menu.Root` a visible `Menu.Trigger`, or expose the same
actions elsewhere in the UI.

## The name of the panel

The trigger gives the panel its name, and a submenu trigger gives the name of its submenu. Set
`aria-label` on `Menu.Content` to give a different name. Do this for a context menu, because its
surface gives no name.

## Checkbox and radio items

The checkable items use the same keyboard, typeahead, pointer, and submenu operation as `Menu.Item`.

- `Menu.CheckboxItem` has `role="menuitemcheckbox"`. Use `bind:checked`, or give `defaultChecked`
  and `onCheckedChange`.
- `Menu.RadioGroup` has `role="group"`, and a `Menu.GroupLabel` in it gives the group its name.
  Use `bind:value`, or give `defaultValue` and `onValueChange`.
- `Menu.RadioItem` has `role="menuitemradio"`. Its `value` is not the identifier for the keyboard.
  Thus two groups can use the same values.
- Each checkable item sets `aria-checked`, `data-state` (`checked` or `unchecked`), and
  `data-checked` while it is checked.
- `Menu.ItemIndicator` is in the DOM only while its item is checked. The default content is a check
  mark. Set `forceMount` to keep the element in the DOM for each state.

```svelte
<Menu.Root>
	<Menu.Trigger>View</Menu.Trigger>
	<Menu.Content>
		<Menu.CheckboxItem bind:checked={showGrid}>
			<Menu.ItemIndicator />
			Show grid
		</Menu.CheckboxItem>
		<Menu.RadioGroup bind:value={sort}>
			<Menu.GroupLabel>Sort by</Menu.GroupLabel>
			<Menu.RadioItem value="name"><Menu.ItemIndicator />Name</Menu.RadioItem>
			<Menu.RadioItem value="date"><Menu.ItemIndicator />Date</Menu.RadioItem>
		</Menu.RadioGroup>
	</Menu.Content>
</Menu.Root>
```

## onOpenChange details

`Menu.Root` and `Menu.SubmenuRoot` use:

- `onOpenChange(open, details)`
- `details.reason`: `trigger-press | imperative-action | none | escape-key | outside-press | focus-out | item-select`
- `details.event?`: native event that triggered the change when available
- `details.cancel()`: stops the change of the open state
- `details.isCanceled`: reflects cancellation state inside the callback

## Anatomy

Import the component and compose its parts:

A context menu swaps the trigger and keeps everything else:

```svelte
<Menu.Root>
	<Menu.ContextTrigger>Right click anywhere in this card</Menu.ContextTrigger>
	<Menu.Content>
		<Menu.Item onAction={edit}>Edit</Menu.Item>
	</Menu.Content>
</Menu.Root>
```

```svelte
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

		<Menu.SubmenuRoot>
			<Menu.SubmenuTrigger>More actions</Menu.SubmenuTrigger>
			<Menu.Content>
				<Menu.Item onAction={archive}>Archive</Menu.Item>
			</Menu.Content>
		</Menu.SubmenuRoot>

		<Menu.Item onAction={remove}>Delete</Menu.Item>
	</Menu.Content>
</Menu.Root>
```

- `Menu.Root`
- `Menu.Trigger`
- `Menu.ContextTrigger`
- `Menu.Content`
- `Menu.Item`
- `Menu.CheckboxItem`
- `Menu.RadioGroup`
- `Menu.RadioItem`
- `Menu.ItemIndicator`
- `Menu.Separator`
- `Menu.Group`
- `Menu.GroupLabel`
- `Menu.SubmenuRoot`
- `Menu.SubmenuTrigger`
