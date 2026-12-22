---
'@human-kit/ui': minor
---

Remove the eight ProseMirror packages. The composer now has its own editor code, thus `@human-kit/ui` has no runtime dependencies. The behavior, the keys, the HTML and the JSON of the value do not change.

- A long document opens faster and uses less memory, and a format change on a long selection is faster.
- A schema, a plugin, a decoration or a selection that an application makes with its own ProseMirror packages still works. If an application imports `prosemirror-*` and does not list it in its own `dependencies`, it must add it.
- New exports of `@human-kit/ui/composer`: `Plugin`, `PluginKey`, `TextSelection`, `NodeSelection`, `AllSelection`, `Decoration`, `DecorationSet`, and the types `ComposerPlugin`, `EditorState`, `EditorView`, `Schema` and `Transaction`. With these, a custom plugin does not need another package.
- When the `schema` prop comes from `prosemirror-model`, `composer.schema` is an equal schema of the package, and not the same object. Use `composer.schema` to make nodes and marks for a transaction.
