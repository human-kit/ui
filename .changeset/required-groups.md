---
'@human-kit/ui': minor
---

`CheckboxGroup` and `Rating`: with `required`, a form now refuses a submit while no box is checked or the value is 0. The browser shows its message, and the focus goes to the first box that is not disabled, or to the rating. A disabled or read-only one does not refuse the form.

**Do you use `required` on a `CheckboxGroup` only for its style?** The form now refuses an empty group there. Remove `required`, and use a class or a `data-*` attribute of your own for the style.
