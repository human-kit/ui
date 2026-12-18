---
'@human-kit/ui': minor
---

Add `Composer`, a headless rich-text editor on ProseMirror, at the new entry point `@human-kit/ui/composer`. The root entry does not export it, so an application that does not import it does not get ProseMirror.

It has bold, italic, strikethrough, inline code, links, bullet and numbered lists, quotes, code blocks, images and hard breaks. Its parts are `Root`, `Content`, `Toolbar` with a roving focus, `Toggle`, `Button`, `UploadTrigger` and `Attachments`. It has Markdown shortcuts, `submitOn` with `onSubmit` (an input method composition never sends), `maxLength`, a clean paste, and uploads with progress, errors, retry and remove. The server writes the document in the markup of the editor, so the text does not move when the editor mounts.

Two separate helpers convert the JSON value: `@human-kit/ui/composer/markdown` (`toMarkdown`, `fromMarkdown`, with no Markdown library) and `@human-kit/ui/composer/html` (`toHTML`, `fromHTML`). `mentionNodeSpec` and the `plugins` prop are the extension points for mentions.
