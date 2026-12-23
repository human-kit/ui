---
'@human-kit/ui': patch
---

Fix PinInput for a soft keyboard that deletes without a `Backspace` key event. The cell put back its character, and the user could not delete it. The deletion now clears the cell as the `Backspace` key does.
