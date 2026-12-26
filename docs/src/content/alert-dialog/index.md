---
title: AlertDialog
description: An accessible alert dialog for Svelte. It asks before an action that you cannot undo, puts the focus on the safe answer, and stays open while an asynchronous action runs.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import List from './demos/list.svelte';
	import listSource from './demos/list.svelte?highlight';
	import api from './api.json';
</script>

# AlertDialog

`AlertDialog` asks a question that the user must answer before the work goes on. Use it before an action that the user cannot undo. For all other content, use a [Dialog](/docs/dialog).

In this demo, the first request fails.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script>
	import { AlertDialog } from '@human-kit/ui';
</script>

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

`Trigger`, `Portal`, `Overlay`, `Title` and `Description` are the parts of `Dialog`. The root takes the same props too, such as `bind:open`.

## Asynchronous actions

Return a promise from `onAction`. The dialog stays open until the promise ends. During that time, `Escape`, the cancel button and a second press do nothing.

When the promise fails, the dialog stays open and the user can try again. The `children` snippet of the root gives the `error`. Show it in an element with `role="alert"`.

Return `false` to keep the dialog open with no error. This is useful when the user must correct a value.

There can be more than one action, for example "Save" and "Do not save". Only the one that runs gets `data-pending`.

### With a form

Give `type="submit"` to the action, and put it in your form. It then sends the form and does not close the dialog. Set `pending` on the root while the form submits, and close the dialog with `bind:open`.

## Focus

The focus goes to `AlertDialog.Cancel`, wherever it is in the panel. Set `initialFocus` on the content for a different element, such as a text field.

When the dialog closes, the focus goes back to the trigger. If there is no trigger, it goes back to the element that had it before. When the action removes that element, give a different one in `triggerRef`.

<Demo source={listSource}><List /></Demo>

## A sheet on a phone

`AlertDialog.Content` is in a grid that fills the screen. Use `align-self: end` and a full width to put it at the bottom of a phone, as in the first demo. There is no swipe that closes it.

## Motion

The panel and the overlay stay in the page until their exit transition ends. Write the start of the entry under `[data-starting-style]`, and the end of the exit under `[data-ending-style]`. Use a transition and not a keyframe animation: it turns back from its place when the user closes the dialog during the entry. See [Motion](/docs/motion).

Make the exit shorter than the entry. With reduced motion, keep only the opacity. During the exit, the focus is already on the trigger, and the page does not scroll.

Keep the place of the error text when there is no error, and give the action a minimum width. The buttons then stay under the pointer.

## Accessibility

- The panel has `role="alertdialog"`. A screen reader reads the title and the description when it opens.
- Give a title and a description at all times. The component gives a warning in development when one is not there.
- A press outside does not close the dialog. `Escape` does, and it is the same as the cancel button.
- The button of an action that runs keeps the focus and has `aria-busy`. The other buttons have `aria-disabled`.
- Write the action on its button: "Delete", and not "Yes".

## API reference

<ApiReference api={api} />
