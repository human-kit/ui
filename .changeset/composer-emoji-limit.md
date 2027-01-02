---
'@human-kit/ui': patch
---

Fix a paste in `Composer` that is longer than `maxLength`: the cut could leave half of an emoji, which
shows as `�` and which some servers refuse.
