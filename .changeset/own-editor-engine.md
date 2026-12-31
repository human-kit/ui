---
'@human-kit/ui': minor
---

pr: #297

Remove the eight ProseMirror packages. The composer now has its own editor code, thus `@human-kit/ui` has no runtime dependencies. The keys, the HTML and the JSON of the value do not change, except for the fixes below.

- A long document opens faster and uses less memory, and a format change on a long selection is faster.
- A schema, a plugin, a decoration or a selection that an application makes with its own ProseMirror packages still works. If an application imports `prosemirror-*` and does not list it in its own `dependencies`, it must add it.
- `ArrowDown` on the last line of a code block at the end of the document goes to a new paragraph. Before, the arrow keys did not go out of the block.
- A paste of spreadsheet cells or of a table keeps the cells and the rows apart, as `A1 | B1` with one paragraph for each row. When the clipboard also has a picture of the cells, the text goes in and the picture is not uploaded. `fromHTML` reads tables in the same way.
- A new `value` object with the same content, as an object in the markup or data that comes again from a server, does not replace the text of the user.
- A caret or a selection that the user made in the server HTML stays when the editor starts. Before, the selection was lost, and after typed text the caret went to the end. With `Composer.Mention`, `aria-autocomplete` is in the server HTML.
- On Android, `Enter` on a real keyboard sends also when the on-screen keyboard app corrects the word at the same time, and the message has the corrected word. Before, it added a line, or sent the word with no correction.
- On Chrome for Android, `Ctrl+Enter` on a real keyboard works. It sends the message, and with `submitOn="none"` it goes out of a code block. `Meta+Enter` does the same as on Linux. Before, the two keys did nothing.
- After a pick of a mention and a quick `Backspace`, an undo gives the chip back, not the text that the user typed.
- New exports of `@human-kit/ui/composer`: `Plugin`, `PluginKey`, `TextSelection`, `NodeSelection`, `AllSelection`, `Decoration`, `DecorationSet`, and the types `ComposerPlugin`, `EditorState`, `EditorView`, `Schema` and `Transaction`. With these, a custom plugin does not need another package.
- When the `schema` prop comes from `prosemirror-model`, `composer.schema` is an equal schema of the package, and not the same object. Use `composer.schema` to make nodes and marks for a transaction.
