---
'@human-kit/ui': patch
---

`ComboBox` with results from a server: `Enter` selected the highlighted row of the query before, when the user pushed it before the answer came. With `filter={null}` and `pending`, the rows of an older text are now not active until the new ones come: `Enter` and the arrow keys do not use them, and a held `Enter` does not select the first new row. A click still selects a row. Set `pending` in `onInputChange`, before a pause of your own.
