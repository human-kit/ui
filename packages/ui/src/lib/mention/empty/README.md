# Mention Empty

## API reference

### Mention.Empty

Name: `Mention.Empty`  
Description: The content while the source gave no item. It has `data-reason="empty"` for an empty query and `data-reason="no-results"` for a query with no match.

| Prop           | Type                             | Default        | Description                              |
| -------------- | -------------------------------- | -------------- | ---------------------------------------- |
| `children`     | `Snippet<[string]>`              | `"No results"` | The content. The snippet gets the query. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`            | The other attributes of the element.     |
