---
'@human-kit/ui': patch
---

Fix `Reasoning.StepTrigger` in a step that has no `Reasoning.StepContent`. Before, the button said that it was collapsed, with `aria-expanded="false"`, and it pointed to an element that did not exist, with `aria-controls`. A screen reader told the user about a detail that could not open. Now the button sets neither attribute while the step has no content. When a `Reasoning.StepContent` comes into the step, the two attributes come back.
