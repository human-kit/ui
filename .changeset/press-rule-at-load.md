---
'@human-kit/ui': patch
---

The first touch on a control no longer restyles the full page. The rule that stops the long press and the double tap now goes in the page as the code of the first control loads. Before, it went in at the first touch, and a new style sheet can make the browser restyle each element. A shadow root and a second document get the rule at their first touch, as before.
