---
'@human-kit/ui': patch
---

Let the page scroll when a finger starts on a vertical `Carousel` at its first or last slide. The viewport had `overscroll-behavior-y: contain` and kept the swipe, thus a user could not scroll the page from there. A horizontal carousel still keeps its swipe past the last slide on its own axis.
