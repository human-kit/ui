---
'@human-kit/ui': patch
---

Fix a focus ring after a programmatic focus with a pointer modality. When the focus came more than 50 ms after the last input, the `focusin` listener read it as a focus from an assistive technology and showed the ring. A touch drop in `Sortable` showed this problem on Android.
