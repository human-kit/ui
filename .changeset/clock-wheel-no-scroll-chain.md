---
'@human-kit/ui': patch
---

Fix the wheels of Clock. A flick that reached the first or the last value of a wheel went on to scroll the page behind it. Each wheel now keeps its scroll (`overscroll-behavior-y: contain`).
