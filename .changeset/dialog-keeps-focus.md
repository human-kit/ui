---
'@human-kit/ui': patch
---

`Dialog.Content` with `shouldCloseOnInteractOutside={false}` keeps the focus when the user presses outside it. Before, the focus went to the page body, and the keyboard had no place to go on from.
