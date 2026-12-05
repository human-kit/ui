---
'@human-kit/ui': patch
---

Slider mounts faster and uses less memory: 200 sliders mount about a third faster and hold about 30 % less memory. A whole value below 1000 in a locale that writes Latin digits is formatted without building a number formatter, which spares the page the cost of the first one; the parts read the locale without a store subscription each, the thumb and the output render their content without a block, and the label registers without an effect. The rendered markup and the behavior are unchanged. The warning about passing both `value` and `defaultValue` no longer fires for a slider that only gets `defaultValue` and a `bind:value`.
