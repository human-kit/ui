---
'@human-kit/ui': minor
---

`Composer` with `submitOn="enter"`: the Enter key of an on-screen keyboard now starts a new line in place of the send. A user of a phone had no way to add a line, because the page cannot see Shift+Enter there. Your send button sends, and Enter on a real keyboard still sends, also when the keyboard is connected to a phone or a tablet. The Enter key shows what it does, with `enterkeyhint`.

The page cannot always know which of the two keyboards gave a key. In doubt, Enter starts a new line, because a send cannot be undone:

- A keyboard that covers the page is an on-screen keyboard, also when the browser makes the window shorter.
- An on-screen keyboard that gives a `code` to its Enter key does not send.
- On Android, only a letter shows that a keyboard is real. Thus a real keyboard sends after its first letter, and an Enter that is its first key starts a new line.

**If your application has no send button**, set the new prop `hasSendButton={false}` on `Composer.Root`. If you do not, a user of a phone cannot send the message. `submitOn="mod+enter"` and `submitOn="none"` do not change.
