---
'@human-kit/ui': patch
---

Keep the current slide of `Carousel` when the viewport changes its size, such as a turn of the phone. The browser moves the scroll offset to keep the slide that it snapped to, and the scroll event of that move came before the new size was measured. The carousel read it as a scroll of the user and went to a different slide.
