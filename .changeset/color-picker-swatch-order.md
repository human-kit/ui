---
'@human-kit/ui': patch
---

The arrow keys in `ColorPicker.SwatchList` follow the order of the page. Before, a swatch that came later at the start of the list, as in a list of the last colors, was the last one for the keyboard. A large palette also mounts faster: 200 swatches take approximately one fifth of the time.
