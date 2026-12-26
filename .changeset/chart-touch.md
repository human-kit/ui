---
'@human-kit/ui': patch
---

fix(chart): charts work better with a finger.

- A finger that slides to the side goes through the points with the tooltip, also on Android. Before, the browser took the slide for the page and closed the tooltip. The page still scrolls up and down from the chart. For a chart in a box that scrolls to the side, give `style="touch-action: auto"` to `Chart.Plot`.
- A tap or a click selects the point that the tooltip shows. Before, a tap near two points could select the other one, and a second tap did not clear the selection.
- A dot or a point of a line on a bar opens its tooltip and takes the click. Before, the bar always won.
- `Chart.Arc` finds a slice up to 12 pixels around it, because a ring can be thinner than a finger.
- A long press does not select the text of the chart.
