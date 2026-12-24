# Toolbar

## Description

`Toolbar` puts a set of controls behind one tab stop. The arrow keys move the focus between the controls, and `Tab` leaves the toolbar. The controls need no wrapper. A button, a toggle, a toggle group, a link and a field work as they are. The trigger of a menu, a select, a popover or a tooltip does too.

## Anatomy

- `Toolbar.Root`
- `Toolbar.Group`
- `Toolbar.Separator`

```svelte
<Toolbar.Root aria-label="Formatting">
	<Toolbar.Group aria-label="History">
		<Button.Root>Undo</Button.Root>
		<Button.Root>Redo</Button.Root>
	</Toolbar.Group>
	<Toolbar.Separator />
	<ToggleGroup.Root selectionMode="multiple" aria-label="Text style">
		<ToggleGroup.Item value="bold">Bold</ToggleGroup.Item>
		<ToggleGroup.Item value="italic">Italic</ToggleGroup.Item>
	</ToggleGroup.Root>
	<input aria-label="Find" />
</Toolbar.Root>
```

## Usage guidelines

- Give each toolbar a name with `aria-label` or `aria-labelledby`.
- Use a toolbar for three controls or more. A smaller set does not save a tab stop.
- Put the controls in the order that the user sees. The arrow keys follow the order of the document.
- Give `focusableWhenDisabled` to a `Button.Root` that the user must find while it is disabled.
- Use `disabled` on a group or on the toolbar to stop all of its items. They stay focusable.

## Behavior

- The toolbar finds its controls in the DOM and sets their `tabindex`. It follows a control that comes, goes, hides or becomes disabled.
- The tab stop is the first control, and then the last control that had the focus.
- The toolbar takes the arrow keys of its axis before a control in it. In a horizontal toolbar, the down key still opens a menu and still steps a number. In a vertical toolbar, it only moves the focus.
- A text field keeps its caret keys, and `Home` and `End`. An arrow key leaves the field only when the caret is at that edge of the text and no text is selected.
- The toolbar selects the text of a field that it enters, the same as `Tab` does. Two presses then go past the field.
- A browser does not tell the position of the caret in an email, number or date input. The arrow keys leave such a field only when it is empty. Use `type="text"` with `inputmode` in a toolbar.

## Accessibility

- The root is a `role="toolbar"` with `aria-orientation`. A group is a `role="group"`.
- The left and right keys move the focus in a horizontal toolbar, and they flip on a right-to-left page. The up and down keys move it in a vertical toolbar. `Home` and `End` go to the ends.
- In a vertical toolbar, open a menu or a select with `Enter`, `Space` or `Alt` with the down key.
- A disabled toolbar or group gives `aria-disabled` and `data-disabled` to each control in it. A control that is not a tab stop also gets them, such as the stepper of a number field. A text field also gets `readonly`. When the toolbar is enabled again, it takes them back. A control that is disabled by itself keeps its own.
- A disabled toolbar or group stops the mouse, touch, wheel and keyboard events before they reach a control. Thus a control of any kind changes no value and runs no action, and it needs no prop. `Tab`, the arrow keys, the hover and the focus continue to work. Thus the tooltip of a disabled control opens.
- A press that is not over ends when the toolbar becomes disabled. A popup that is open and is not in the toolbar element stays open, and it continues to work.

## API reference

- `Toolbar.Root`: `orientation?: 'horizontal' | 'vertical'` (`'horizontal'`), `loop?: boolean` (`true`), `disabled?: boolean` (`false`), `element?` (bindable)
- `Toolbar.Group`: `disabled?: boolean` (`false`), `element?` (bindable)
- `Toolbar.Separator`: `decorative?: boolean` (`false`), `element?` (bindable)
