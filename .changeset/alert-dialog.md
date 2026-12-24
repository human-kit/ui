---
'@human-kit/ui': minor
---

Add `AlertDialog`, a question that the user must answer. It is a `Dialog` with `role="alertdialog"`. The focus starts on the cancel button, and a press outside does not close it. `AlertDialog.Action` takes an `onAction` function. The dialog stays open while its promise runs, and also when it fails.
