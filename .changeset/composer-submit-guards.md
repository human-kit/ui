---
'@human-kit/ui': patch
---

Fix five problems in `Composer` and `Mention`.

- `submit()` and the submit keys do not send while an attachment uploads or has failed, so no file is lost. The context has a new `failed` value and the root has `data-failed`. A retry or a remove lets the message go.
- `isEmpty` and `data-empty` are `true` for a message of spaces and empty lines only. A message with a chip, an image or an attachment is not empty.
- A file that falls on the root, outside the editor, is taken as a file that falls on the editor. The browser no longer opens it.
- `setLink` adds `https://` to a text that clearly is a domain, such as `example.com`.
- Enter does not reach the editor while the mention list is open and loads. The list keeps its options while it plays its exit animation.
