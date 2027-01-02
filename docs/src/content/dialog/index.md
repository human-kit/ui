---
title: Dialog
description: An accessible modal dialog with trigger, portal, overlay, and content parts, plus nested dialog stacking.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Nested from './demos/nested.svelte';
	import nestedSource from './demos/nested.svelte?highlight';
	import api from './api.json';
</script>

# Dialog

This is an accessible modal pattern with a trigger part, a portal part, an overlay part, and a content part. A dialog can contain a second dialog. In a stack of dialogs, only the top dialog obeys the global close interactions.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

All of the parts are in `Dialog.Root`. `Dialog.Trigger` opens the dialog. The modal layers, `Dialog.Overlay` and `Dialog.Content`, are in `Dialog.Portal`. The `children` snippet of the root receives the state functions: `close`, `open`, `toggle`, and `isOpen`.

```svelte
<script>
	import { Dialog } from '@human-kit/ui';
</script>

<Dialog.Root>
	{#snippet children({ close })}
		<Dialog.Trigger>Open</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content>...</Dialog.Content>
		</Dialog.Portal>
	{/snippet}
</Dialog.Root>
```

## Controlled state

Bind `open` on `Dialog.Root` to control the dialog from your own code. Then a trigger is optional. Use `defaultOpen` when the component controls the state. The `onOpenChange` prop reports each change.

## Nested dialogs

Put a `Dialog.Root` in the content of a different dialog to make a stack. The component controls the stack. Each overlay and each panel gets a higher z-index. The `Escape` key and a click outside close only the top dialog.

<Demo source={nestedSource}><Nested /></Demo>

## Back on a phone

On Android, the Back button or gesture closes the top layer, and the page stays. A dialog, a drawer, a popover, a menu and a list are layers. Each Back closes one layer. When no layer is open, Back leaves the page as usual.

Back follows the rules of the `Escape` key:

- With `shouldCloseOnEscape={false}`, the dialog stays open.
- With `controlledOpen`, the dialog stays open if you do not send the new value down.
- A browser lets a page keep Back only one time for each user action. Thus, if the dialog stays open, a second Back with no tap before it leaves the page.
- A popover, a menu or a list in the dialog reports the reason `escape-key`.
- Some parts use `Escape` for a step of their own. For example, a search field clears its text, and a calendar goes back to the days. Back does not do that step: it closes the layer.

On Android, the component uses [`CloseWatcher`](https://developer.mozilla.org/en-US/docs/Web/API/CloseWatcher). In a browser without it, Back leaves the page. On other systems, the component does not use it. A browser that asks for the desktop version of a site does not say that the system is Android. Some tablets do this by default. There, Back leaves the page.

### Changes that are not saved

Back sends no key. Thus, to stop a close, do the check in `onOpenChange`, not in a `keydown` listener. For a dialog or a drawer, use `controlledOpen` and do not send the new value down. For a popover or a menu, call `details.cancel()`.

### A history entry for an overlay

Some applications add a history entry when an overlay opens, and close the overlay only on `popstate`. There, the first Back closes the layer and the entry stays. The user must then use Back one more time. The `Escape` key and a close button keep the entry too.

Thus, call `history.back()` in `onOpenChange` when the layer closes for a reason other than `popstate`. This example uses the [shallow routing](https://svelte.dev/docs/kit/shallow-routing) of SvelteKit. A `popstate` changes `page.state` and does not call `onOpenChange`:

```svelte
<script lang="ts">
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { Dialog } from '@human-kit/ui';

	// Declare `filters?: boolean` in `App.PageState`.
	function handleOpenChange(open: boolean) {
		if (open) pushState('', { filters: true });
		else if (page.state.filters) history.back();
	}
</script>

<Dialog.Root open={!!page.state.filters} onOpenChange={handleOpenChange}>
	<Dialog.Trigger>Filters</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay />
		<Dialog.Content aria-label="Filters">
			<Dialog.Close>Close</Dialog.Close>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
```

## Usage guidelines

- Put all of the dialog parts in `Dialog.Root`.
- Use `Dialog.Trigger` as the button that opens the dialog.
- Put the modal layers in `Dialog.Portal`.
- Use `Dialog.Overlay` and `Dialog.Content` together for the usual modal behavior.
- Use nested `Dialog.Root` parts when you need a stack. The component controls which dialog is on top.
- Use `shouldCloseOnEscape` and `shouldCloseOnInteractOutside` on `Dialog.Content` to stop the default close interactions.

## Accessibility

- While the dialog is open, `Dialog.Content` has `role="dialog"` with `aria-modal="true"`.
- The focus stays in the open dialog. Assistive technology does not read the content outside the dialog.
- While a modal dialog is open, the body does not scroll.
- The `Escape` key closes the top dialog. When a dialog closes, the focus goes back to the trigger.
- A press outside the dialog, for example on `Dialog.Overlay`, closes it and does nothing more. The press does not activate the element under it after the overlay goes away.

## API reference

<ApiReference api={api} />
