# Carousel VirtualItems

## API reference

### Carousel.VirtualItems

Name: `Carousel.VirtualItems`  
Description: The slides of a long list. Only the slides near the viewport are in the page.

| Prop           | Type                                           | Default     | Description                                                   |
| -------------- | ---------------------------------------------- | ----------- | ------------------------------------------------------------- |
| `items`        | `readonly T[]`                                 | required    | All of the items.                                             |
| `children`     | `Snippet<[item: T, index: number]>`            | required    | The slide of an item, as a `Carousel.Item` with this `index`. |
| `getKey`       | `(item: T, index: number) => string \| number` | `item.id`   | The key of an item. Without an `id`, it is the index.         |
| `estimateSize` | `(item: T, index: number) => number`           | `undefined` | The size of a slide before its first measure.                 |
| `overscan`     | `number`                                       | visible + 1 | The number of slides before and after the visible ones.       |

## Notes

- It renders no element.
- Each slide measures itself, thus the slides can have different sizes.
- The slide with the focus stays in the page until the focus leaves.
- The scroll range is one million pixels at most. It follows the slides when they are at rest.

```svelte
<Carousel.VirtualItems items={photos}>
	{#snippet children(photo, index)}
		<Carousel.Item {index}>{photo.title}</Carousel.Item>
	{/snippet}
</Carousel.VirtualItems>
```
