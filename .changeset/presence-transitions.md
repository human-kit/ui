---
'@human-kit/ui': minor
---

Start the enter transition of a floating part or an overlay at once, and add attributes to write it.

- A CSS transition on `data-entering` waited for its own time and 50 ms more before it moved: a menu with a fade of 150 ms stayed invisible for more than 200 ms. It now starts in the first frame. `data-entering` goes away after that frame when a transition that waits for it is the only motion. Keyframe animations do not change.
- `data-starting-style` and `data-ending-style` are now on the content and the overlay of `Popover`, `Menu`, `Dialog` and `Drawer`, on the content of `Tooltip`, on `Toast` and on the popup of `Mention`. They write a transition with no other code.
- A part that opens again in the middle of its exit goes back from where it is. Before, a transition went to its end first.
- A part that closes with no motion goes away before the next paint. Before, it stayed for one frame next to the content that took its place.
- `Tooltip.Content` has `data-instant` when it shows with no delay, and when the next tooltip of the group replaces it.
- `Dialog.Overlay` has `data-nested` when a dialog or a drawer is open behind it, and `Drawer.Overlay` has it also in front of a dialog.
- A `Drawer` that opens again in the middle of a swipe exit goes back to its place.
- A second `Escape` during the exit of a `Dialog` or a `Drawer` closes the layer below. Before, the layers ignored the key until the exit ended.

If your code uses `data-entering` with a transition for more than the start values, for example to stop the pointer during the enter, that rule now applies for one frame only. Use a keyframe animation to keep the attribute through the motion.
