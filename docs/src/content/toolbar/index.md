---
title: Toolbar
description: An accessible toolbar for Svelte. Group buttons, toggles, links, fields and menu, select, popover or tooltip triggers behind one tab stop, with arrow keys, RTL and disabled groups.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Vertical from './demos/vertical.svelte';
	import verticalSource from './demos/vertical.svelte?highlight';
	import Disabled from './demos/disabled.svelte';
	import disabledSource from './demos/disabled.svelte?highlight';
	import api from './api.json';
</script>

# Toolbar

`Toolbar` puts a set of controls behind one tab stop. The arrow keys move the focus between the controls, and `Tab` leaves the toolbar. Thus a keyboard user goes past ten controls with one key.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

Put the controls in the toolbar as they are. They need no wrapper and no prop. The toolbar finds them in the document, in their order, and it holds their `tabindex`.

```svelte
<script>
	import { Button, ToggleGroup, Toolbar } from '@human-kit/ui';
</script>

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
	<a href="/help">Help</a>
</Toolbar.Root>
```

- `Toolbar.Root` is the toolbar.
- `Toolbar.Group` is a set of related controls with a name. It is optional.
- `Toolbar.Separator` is a line between two sets. It is a [Separator](/docs/separator) that crosses the toolbar.

These controls work in a toolbar: `Button`, `Toggle`, `ToggleGroup`, `RadioGroup`, `Checkbox`, `Switch`, `NumberField`, and the triggers of `Menu`, `Select`, `Popover`, `Dialog` and `Tooltip`. Each native link, button and field works too.

## Orientation

A toolbar is horizontal by default, and the left and right keys move the focus. Give `orientation="vertical"` for the up and down keys. The orientation does not change the layout: set the direction with your styles.

<Demo source={verticalSource}><Vertical /></Demo>

The toolbar takes the arrow keys of its axis before the control in it. In a horizontal toolbar, the down key still opens a menu and still steps a number. In a vertical toolbar, `Enter`, `Space` or `Alt` with the down key opens a menu or a select.

The focus goes from the last control to the first one. Give `loop={false}` to stop it at the ends.

## Text fields

A text field in the toolbar keeps its keys. The arrow keys move the caret, and `Home` and `End` go to the ends of the text. An arrow key gives the focus to the next control only when the caret is at that edge of the text.

The toolbar selects the text of a field that it enters, the same as `Tab` does. Thus two presses of an arrow key go past a field with a long text.

A browser does not tell the position of the caret in an email, number or date input. The arrow keys leave such a field only when it is empty. In a toolbar, use `type="text"` with `inputmode`, or a [NumberField](/docs/numberfield).

## Disabled items

The arrow keys do not stop on a control with the native `disabled` attribute. Give `focusableWhenDisabled` to a `Button.Root` that the user must find while it does nothing, such as an undo button.

Give `disabled` to a `Toolbar.Group`, or to the toolbar, to stop all of its controls. They stay focusable, and each one gets `aria-disabled="true"` and `data-disabled="true"`. Thus the styles that your buttons have for the disabled state apply here too. The inner parts of a control also get them, such as the steppers of a `NumberField`. A control that is disabled by itself stays disabled when you enable the toolbar.

In a page from the server, the group has `data-disabled` from the start, and its controls get theirs when the script runs. To show the disabled state from the first paint, put the style on the group, as in the demo: `data-disabled:opacity-40`.

The toolbar stops the mouse, touch, wheel and keyboard events before they reach a control. Thus a native control or a button of your own is disabled too, and it needs no prop. The tooltip of a disabled control still opens. A popup that is already open stays open. Close it if its content must not change.

<Demo source={disabledSource}><Disabled /></Demo>

## Usage guidelines

- Give each toolbar a name with `aria-label` or `aria-labelledby`.
- Use a toolbar for three controls or more. A smaller set does not save a tab stop.
- Put the controls in the order that the user sees. The arrow keys follow the order of the document.
- Give the same `orientation` to a `ToggleGroup` in a vertical toolbar.

## Accessibility

- The toolbar is a `role="toolbar"` with `aria-orientation`. A group is a `role="group"`.
- `Tab` goes to the last control that had the focus, or to the first control. `Tab` again leaves the toolbar.
- On a right-to-left page, the left key goes to the next control.
- A control that comes, goes, hides or becomes disabled does not leave the toolbar without a tab stop.

## API reference

<ApiReference api={api} />
