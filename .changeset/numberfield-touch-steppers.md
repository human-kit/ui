---
'@human-kit/ui': patch
---

Fix the step buttons of NumberField for a finger or a pen. A touch that started on a button and became a scroll changed the value, and a tap moved the focus to the input, so the keyboard of the phone opened over the field. Now the button steps when the tap ends (or when the finger has been held, and then it repeats), a scroll that starts on it does nothing, and the focus stays where it was. A mouse is not changed.
