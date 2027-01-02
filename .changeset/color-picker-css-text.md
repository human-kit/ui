---
'@human-kit/ui': patch
---

`ColorPicker` reads the percents and the degrees of a CSS color, for example `rgb(51 102 204 / 50%)` and `hsl(210deg 50% 50%)`. Before, an alpha of `50%` became a full alpha, `rgb(100%, 0%, 0%)` was a dark red, and a hue in degrees was not a color.
