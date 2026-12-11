---
'@human-kit/ui': minor
---

Rating: during a drag, each `Rating.Item` now carries `--rating-item-proximity`, from 0 to 1. The item under the pointer has 1, the items next to it have 0.5, and the items two items away have 0. The value follows the pointer smoothly, thus a scale from it gives a dock-style magnification: the star under the finger grows the most, and its neighbors less. The property is not set on a hover without a press.
