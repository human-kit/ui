---
'@human-kit/ui': patch
---

Fix the Slider in a right-to-left page. Its thumbs were not mirrored until the first press. In the HTML of the server, the thumbs of the Slider and of the ColorPicker are now at their place too, but for the centering.

A `dir` that changes later now moves the thumbs of the Slider and of the ColorPicker, the preview of the Rating, and the indicator of the Tabs. It also moves the open panel of a vertical NavigationMenu, and the handles that resize the columns of the Table and the DataGrid.
