# AlertDialog

## Description

`AlertDialog` asks a question that the user must answer, for example before a deletion. It is a `Dialog` with a safe start and a pending state. A press outside does not close it.

## Anatomy

- `AlertDialog.Root`
- `AlertDialog.Trigger`
- `AlertDialog.Portal`
- `AlertDialog.Overlay`
- `AlertDialog.Content`
- `AlertDialog.Title`
- `AlertDialog.Description`
- `AlertDialog.Cancel`
- `AlertDialog.Action`

```svelte
<AlertDialog.Root>
	<AlertDialog.Trigger>Delete</AlertDialog.Trigger>
	<AlertDialog.Portal>
		<AlertDialog.Overlay />
		<AlertDialog.Content>
			<AlertDialog.Title>Delete the project?</AlertDialog.Title>
			<AlertDialog.Description>You cannot undo this.</AlertDialog.Description>
			<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action onAction={() => remove(project)}>Delete</AlertDialog.Action>
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>
```

## Usage guidelines

- Use it only for a question that stops the work. Use `Dialog` for all other content.
- Always give a title and a description. The component gives a warning in development when one is not there.
- Write the action on its button: "Delete", and not "Yes".
- Show the `error` of the root in a `role="alert"` element when an action can fail.
- Give a different `triggerRef` when the action removes the trigger. The focus then has a place to go.

## Behavior

- `onAction` runs, then the dialog closes. With a promise, the dialog stays open until the promise ends.
- The dialog stays open when `onAction` returns `false` or throws an error.
- While an action runs, `Escape`, `AlertDialog.Cancel` and a second press do nothing. The `close` function of the root closes the dialog at all times.
- An answer that comes after the dialog closed does nothing.
- There is no swipe to close it. A sheet at the bottom of a phone needs only CSS.

## Accessibility

- The panel has `role="alertdialog"` and `aria-modal="true"`. A screen reader reads the title and the description when it opens.
- The focus goes to `AlertDialog.Cancel`, wherever it is in the panel. Set `initialFocus` on the content for a different element.
- The button of an action that runs keeps the focus and has `aria-busy`. The other buttons have `aria-disabled`.
- When it closes, the focus goes back to the trigger, or to the element that had it before.

## API reference

- `AlertDialog.Root`: the props of `Dialog.Root`, and `pending?: boolean` (`false`)
- `AlertDialog.Content`: the props of `Dialog.Content`, and `initialFocus?`. `shouldCloseOnInteractOutside` is `false`.
- `AlertDialog.Cancel`: the props of `Button.Root`
- `AlertDialog.Action`: the props of `Button.Root`, and `onAction?: () => unknown`
- `AlertDialog.Trigger`, `Portal`, `Overlay`, `Title`, `Description`: the parts of `Dialog`
