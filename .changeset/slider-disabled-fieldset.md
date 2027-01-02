---
'@human-kit/ui': patch
---

A press on `Slider.Track` or on `Slider.Thumb` does nothing in a `<fieldset disabled>`. Before, the pointer moved the value, but the form did not send it.
