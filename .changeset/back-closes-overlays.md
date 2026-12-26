---
'@human-kit/ui': patch
---

On Android, the Back button or gesture now closes the open Dialog, Drawer, Popover, Menu, Select or ComboBox, and the page stays. Before, it went to the previous page. Each Back closes one layer, the top one first.

Back follows the rules of `Escape`: `shouldCloseOnEscape`, a refused or canceled close, and the reason `escape-key` where `onOpenChange` gives a reason. When a layer refuses to close, the browser lets the page keep Back only one time for each user action.

It works in a browser with `CloseWatcher`. `Escape` on a keyboard works as before.
