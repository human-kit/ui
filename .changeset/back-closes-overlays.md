---
'@human-kit/ui': minor
---

pr: #398

On Android, the Back button or gesture now closes the open Dialog, Drawer, Popover, Menu, Select, ComboBox or Mention list, and the page stays. Before, it went to the previous page. Each Back closes one layer, the top one first.

Back follows the rules of `Escape`: `shouldCloseOnEscape`, a refused or canceled close, and the reason `escape-key` where `onOpenChange` gives a reason. A ComboBox closed by Back drops the text that was not committed, as with `Escape`. When a layer refuses to close, the browser lets the page keep Back only one time for each user action. A step that a part does with `Escape` inside a layer, such as a SearchField that clears its text, is not done by Back: Back closes the layer.

It works on Android, in a browser with `CloseWatcher`. Other systems do not change. A browser that asks for the desktop version of a site, as some tablets do by default, does not say that the system is Android: there, Back leaves the page.

Two things to check in your application:

- Do you add a history entry when an overlay opens, and close the overlay only on `popstate`? The user now needs two Backs: the first closes the layer and keeps the entry, as `Escape` and a close button do. Call `history.back()` in `onOpenChange` when the layer closes for a reason other than `popstate`.
- Do you stop a close because of changes that are not saved? Do the check in `onOpenChange`, not in a `keydown` listener: Back sends no key.

With the shallow routing of SvelteKit:

```ts
function handleOpenChange(open: boolean) {
	if (open) pushState('', { filters: true });
	else if (page.state.filters) history.back();
}
```

```svelte
<Dialog.Root open={!!page.state.filters} onOpenChange={handleOpenChange}>
```
