---
'@human-kit/ui': patch
---

Open an overlay faster at the first touch of a page. In Chrome, the first touch on a control restyled and laid out the full page, before the overlay could open. The cause was the place of the rule that keeps a long press from selecting a label. The rule is now in the first cascade layer of your page, and Chrome changes only the control. Your classes win over it as before.
