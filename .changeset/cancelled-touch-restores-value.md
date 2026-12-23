---
'@human-kit/ui': patch
---

A touch that the browser cancels puts the value back. `Slider`, the channel sliders of `ColorPicker`, `Rating` and the splitter (`Separator`) kept the value that a cancelled touch had reached, and a slider reported it as changed. They now go back to the value from before the press, and report no end of change.
