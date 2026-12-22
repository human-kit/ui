---
'@human-kit/ui': patch
---

A swipe across a slider scrolls the page and keeps the value. The track and the thumb of `Slider` and of the channel sliders of `ColorPicker` had `touch-action: none`, so a vertical swipe that started on a horizontal slider did nothing to the page. They now have `pan-y` (`pan-x` for a vertical slider). A finger that presses the track waits for the first move: along the slider it is a drag, across it is a scroll, and a release without a move is a tap that sets the value. The 2D area of the color picker keeps `touch-action: none`.

A finger on a thumb waits for its direction too: the first pixels of a page scroll that starts on a thumb do not change the value before the browser takes the touch.
