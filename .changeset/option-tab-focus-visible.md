---
'@human-kit/ui': patch
---

Show the focus ring for Option+Tab on Apple platforms. Safari uses these keys to go to links and buttons. After a click, the components did not count them as keyboard navigation, and `data-focus-visible` stayed off.
