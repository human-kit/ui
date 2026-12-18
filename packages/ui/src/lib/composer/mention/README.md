# Composer Mention

## API reference

### Composer.Mention

Name: `Composer.Mention`  
Description: Connects the composer to the nearest `Mention.Root`. Typing a trigger opens `Mention.Popup` at the caret, and a pick puts an atomic chip in the text. It renders no element.

| Prop          | Type                      | Default     | Description                                                 |
| ------------- | ------------------------- | ----------- | ----------------------------------------------------------- |
| `node`        | `string`                  | `'mention'` | The name of the chip node in the schema.                    |
| `chip`        | `Snippet<[MentionToken]>` | `undefined` | The content of each chip, on the client.                    |
| `pasteMarkup` | `boolean`                 | `true`      | Turns pasted plain text with the mention markup into chips. |

Data attributes: each chip has `data-mention-token`, `data-trigger`, `data-id`, `data-label` and `contenteditable="false"`, and `data-mention-data` when it has data. While the suggestions show, the content has `data-mention-open` and `data-trigger`.
