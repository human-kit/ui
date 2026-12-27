---
'@human-kit/ui': minor
---

Add the `pending` prop to `Autocomplete.Root`, for results from a server. With `filter={null}`, `Enter` selected the highlighted row of the query before, when the user pushed it before the answer came. While `pending` is `true`, the rows of an older text are not active: `Enter` and the arrow keys do not use them, and `Enter` does not submit a form around the field. A click still selects a row. The wait also ends when one of the old rows leaves the list. The root gets `data-pending` and `aria-busy`.
