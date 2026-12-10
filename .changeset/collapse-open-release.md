---
'@human-kit/ui': patch
---

Collapsible and Accordion panels finish opening again. Since 1.10, a panel that opened kept `data-starting-style` for good: mounting its content handed the panel element over again, and that cancelled the frame that ends the starting style, so a panel styled to collapse under `data-starting-style` stayed at zero height and transparent. The frame now survives the hand-over.
