---
'@human-kit/ui': patch
---

A toggle of `ToggleGroup` can take the place of another one with the same value. The page stopped
with the error "values must be unique" in these cases:

- An `{#if}` or a `{#key}` that replaces a toggle.
- New keys for the same toggles, such as after a new load of the data.
- A list with no keys whose toggles move, or whose first toggle goes away.

The toggles keep their selected state in each of them. The toggles that leave in one update are one
call of `onChange`, and not one call for each toggle.
