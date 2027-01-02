---
'@human-kit/ui': patch
---

Fix three texts that `toMarkdown` wrote as another thing. A line such as `>100 people` became a quote
with no `>`. A link right after `!` became an image, and a link right after `@` or `#` became a
mention.
