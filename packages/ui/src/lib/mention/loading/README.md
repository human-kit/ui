# Mention Loading

## API reference

### Mention.Loading

Name: `Mention.Loading`  
Description: The content while a function source has not answered the current query. With `error`, it also shows when the source failed.

| Prop           | Type                             | Default      | Description                          |
| -------------- | -------------------------------- | ------------ | ------------------------------------ |
| `children`     | `Snippet`                        | `"Loading…"` | The content while the source works.  |
| `error`        | `Snippet`                        | `undefined`  | The content when the source failed.  |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`          | The other attributes of the element. |
