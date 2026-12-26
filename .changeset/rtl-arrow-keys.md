---
'@human-kit/ui': patch
---

Fix the arrow keys of three components in a right-to-left page.

- `Tree`: the left arrow now expands a node, and the right arrow collapses it.
- `ComboBox`: the right arrow now goes from the start of the text to the tags, and the left arrow goes back to the input.
- `ColorPicker`: the up and down arrows went the wrong way through the swatches. They now go up and down as in a left-to-right page.
