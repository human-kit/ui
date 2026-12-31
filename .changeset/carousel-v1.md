---
'@human-kit/ui': minor
---

pr: #296

Add the Carousel primitive with `Root`, `Viewport`, `Item`, `VirtualItems`, `Previous`, `Next`, `SlideTriggers`, `SlideTrigger`, `Autoplay` and `Status`. The browser scrolls the slides, thus a touch and a trackpad keep their momentum, and the carousel is usable before the script runs. It has one or more slides per view with a fraction, a gap and an alignment, slides of different sizes, moves by slide or by page, a loop without copies, a mouse drag, a vertical axis and right-to-left pages. A new size of the viewport, such as a turn of the phone, keeps the current slide. At its first or last slide, a vertical carousel lets a finger scroll the page. `stacked` and `--carousel-slide-progress` give a fade, a scale or a coverflow from CSS. `data-overflow-x-start`, `data-overflow-x-end` and `data-has-overflow-x` tell where there are more slides, and `progress` gives `--carousel-progress` to the root. `Carousel.VirtualItems` keeps only the slides near the viewport in the page, and it measures each one. `Carousel.Autoplay` stops for the mouse, the focus, a hidden tab and a user who asks for less motion.
