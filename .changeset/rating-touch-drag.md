---
'@human-kit/ui': patch
---

Rating: a drag with a finger stays on the rating. The interactive root now has `touch-action: none`, `user-select: none` and `-webkit-touch-callout: none`, and it cancels the touch moves of a drag. Thus a swipe does not go back to the page before, and a long press does not select the text near the items. During a press, the rating also stops the menu of the page and the text selection. The root and the items show `data-dragging` from the press to the release. A disabled or read-only rating does not set these rules, thus a swipe on it scrolls the page.
