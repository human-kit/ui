---
'@human-kit/ui': patch
---

fix(chart): draw a chart in a narrow box correctly before the web fonts of the page arrive

In a narrow box, as on a phone, some charts started with a plot that was much too small or turned around. The bars then went to the left, out of the chart. The chart corrected itself when the web fonts of the page arrived, thus a slow connection showed the error for longer. Versions 1.22.3 and 1.22.4 have this error too.

- An axis measures its labels only when the page shows them at the present width.
- The space that the labels need belongs to one width. A new width starts again.
- The margins cannot be larger than the chart. In a box that is too small for the labels, the plot has no size.
