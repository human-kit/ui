---
'@human-kit/ui': patch
---

An option of `CheckboxGroup` can take the place of another one with the same value. The page stopped
with the error "values must be unique" in these cases:

- An `{#if}` or a `{#key}` that replaces an option.
- New keys for the same options, such as after a new load of the data.
- A list with no keys whose options move, or whose first option goes away.

The options keep their checked state in each of them.
