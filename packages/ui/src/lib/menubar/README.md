# Menubar

## Description

`Menubar` is a row of menus, like the menu bar of a desktop application. It obeys the WAI-ARIA menubar pattern: the bar has `role="menubar"`, and each trigger is a `role="menuitem"` that opens a `role="menu"` panel. Each menu of the bar is a `Menu`: the bar adds the moves between the menus.

## Anatomy

```svelte
<Menubar.Root aria-label="Editor">
	<Menubar.Menu value="file">
		<Menubar.Trigger>File</Menubar.Trigger>
		<Menubar.Content>
			<Menubar.Item onAction={create}>New file</Menubar.Item>
			<Menubar.SubmenuRoot>
				<Menubar.SubmenuTrigger>Share</Menubar.SubmenuTrigger>
				<Menubar.Content>
					<Menubar.Item onAction={copyLink}>Copy link</Menubar.Item>
				</Menubar.Content>
			</Menubar.SubmenuRoot>
		</Menubar.Content>
	</Menubar.Menu>
</Menubar.Root>
```

- `Menubar.Root`
- `Menubar.Menu`
- `Menubar.Trigger`
- `Menubar.Content`

These parts are the parts of `Menu` with the same name. Refer to the README of `Menu`:

- `Menubar.Item`
- `Menubar.CheckboxItem`
- `Menubar.RadioGroup`
- `Menubar.RadioItem`
- `Menubar.ItemIndicator`
- `Menubar.Separator`
- `Menubar.Group`
- `Menubar.GroupLabel`
- `Menubar.SubmenuRoot`
- `Menubar.SubmenuTrigger`

## Usage guidelines

- Give the bar a name with `aria-label` or `aria-labelledby`.
- Use `Menubar.Content` for the panel of a menu and for the panel of a submenu. A `Menu.Content` in a submenu does not have the arrow keys between the menus of the bar.
- The component holds the open state. Give each `Menubar.Menu` a `value`, and use `bind:value` on the root to read or set the open menu.
- Call `details.cancel()` in the `onChange` of the root, or in the `onOpenChange` of a `Menubar.Menu`, to stop a change. When a menu refuses to close, no other menu opens.
- Use a menubar for the commands of an application, not for the links of a website.

## Accessibility

- The bar is one tab stop: the last trigger that had the focus, or the first enabled trigger.
- `ArrowRight` and `ArrowLeft` go to the next trigger and to the previous one. While a menu is open, they open the menu of that trigger, with the focus on its first item.
- `Enter`, `Space` and `ArrowDown` open a menu on its first item, and `ArrowUp` on its last item.
- `Home`, `End` and a character move the focus on the bar.
- In a vertical bar, `ArrowUp` and `ArrowDown` move the focus, `ArrowRight` opens a menu, and `ArrowLeft` closes it.
- In a right-to-left page, `ArrowRight` and `ArrowLeft` change places, on the bar and in the submenus.
