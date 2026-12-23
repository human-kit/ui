---
'@human-kit/ui': patch
---

`Rating`: with `required`, a form now refuses a submit while the value is 0. The browser shows its message, and the focus goes to the rating. Before, `required` only told assistive technology that the rating was necessary.
