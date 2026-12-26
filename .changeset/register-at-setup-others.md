---
'@human-kit/ui': patch
---

Fix a Progress, a RadioGroup, a Slider or a Toast that lost its name when its label, title or description was replaced. The root now keeps each registered id as its own entry, so a part that leaves no longer removes the id of the part that replaced it.
