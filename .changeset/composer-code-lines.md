---
'@human-kit/ui': patch
---

pr: #297

Fix `Composer`: a change of a paragraph with line breaks to a code block joined its lines. The lines now stay, and a change back gives the line breaks again.

A paste of HTML that keeps its newlines (`white-space: pre-wrap`) now keeps them as line breaks. Before, they became spaces. One newline at the start and at the end of a block, and the indentation between tags, are left out.

Also, on Android, `Shift+Enter` of a real keyboard added a space. It now adds a line break.
