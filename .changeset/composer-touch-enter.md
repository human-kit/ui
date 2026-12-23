---
'@human-kit/ui': minor
---

`Composer` with `submitOn="enter"`: the Enter key of an on-screen keyboard now starts a new line in place of the send. A user of a phone had no way to add a line, because the page cannot see Shift+Enter there. Your send button sends, and Enter on a real keyboard still sends, also when the keyboard is connected to a phone or a tablet. The Enter key shows what it does, with `enterkeyhint`.

**If your application has no send button**, set the new prop `hasSendButton={false}` on `Composer.Root`. If you do not, a user of a phone cannot send the message. `submitOn="mod+enter"` and `submitOn="none"` do not change.
