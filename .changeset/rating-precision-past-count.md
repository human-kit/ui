---
'@human-kit/ui': patch
---

The value of a `Rating` does not go past `count` when `precision` does not divide it. Before, a precision of `0.4` gave a highest value of `5.2` on a scale of 5.
