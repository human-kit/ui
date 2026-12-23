# Carousel Root

## API reference

### Carousel.Root

Name: `Carousel.Root`  
Description: The set of slides. It holds the index and the options, and it is a `region` with the role description "carousel".

| Prop              | Type                                 | Default        | Description                                                                             |
| ----------------- | ------------------------------------ | -------------- | --------------------------------------------------------------------------------------- |
| `index`           | `number`                             | `0`            | The index of the current slide, which is always a stop. Bindable.                       |
| `defaultIndex`    | `number`                             | `0`            | The first index, when the carousel holds its own state.                                 |
| `controlledIndex` | `boolean`                            | `false`        | Your state controls the index. The slides go back when you do not accept a change.      |
| `onChange`        | `(index, { reason, event }) => void` | `undefined`    | The current slide changed, also while the slides move.                                  |
| `onChangeEnd`     | `(index, { reason, event }) => void` | `undefined`    | The slides are at rest on a different slide.                                            |
| `count`           | `number`                             | `undefined`    | The number of slides, for the server.                                                   |
| `orientation`     | `'horizontal' \| 'vertical'`         | `'horizontal'` | The scroll axis.                                                                        |
| `slidesPerView`   | `number`                             | `1`            | The number of slides in the viewport. A fraction shows a part of the next slide.        |
| `gap`             | `number \| string`                   | `0`            | The space between two slides. A number is in pixels.                                    |
| `align`           | `'start' \| 'center' \| 'end'`       | `'start'`      | The edge that the current slide aligns to.                                              |
| `snap`            | `boolean`                            | `true`         | The slides come to rest on a stop.                                                      |
| `moveBy`          | `'slide' \| 'page' \| number`        | `'slide'`      | The distance between two stops.                                                         |
| `loop`            | `boolean`                            | `false`        | The first slide comes after the last one.                                               |
| `stacked`         | `boolean`                            | `false`        | Keeps the slides at one place, one above the other.                                     |
| `progress`        | `boolean`                            | `false`        | Sets `--carousel-progress` on the root, and `--carousel-current` on each slide trigger. |
| `slideProgress`   | `boolean`                            | `false`        | Sets `--carousel-slide-progress` on the slides near the viewport.                       |
| `autoHeight`      | `boolean`                            | `false`        | Gives the viewport the height of the highest slide in view.                             |
| `mouseDrag`       | `boolean`                            | `true`         | A mouse can drag the slides.                                                            |
| `disabled`        | `boolean`                            | `false`        | Stops each movement that the user can make.                                             |
| `context`         | `CarouselContext`                    | `undefined`    | The state and the methods. Use `bind:context` to read it.                               |
| `class`           | `string`                             | `undefined`    | The CSS class names of the element.                                                     |
| `element`         | `HTMLDivElement \| null`             | `undefined`    | The element. Use `bind:element` to read it.                                             |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>`     | `-`            | Other attributes go to the `<div>`.                                                     |

Data attributes:

- `data-orientation`, `data-loop`, `data-dragging`, `data-disabled`, `data-focus-within` and `data-focus-visible`.
- `data-has-overflow-x`, `data-has-overflow-y`: present while the slides do not all fit.
- `data-overflow-x-start`, `data-overflow-x-end`, `data-overflow-y-start`, `data-overflow-y-end`: present while slides are hidden at that edge. A loop always has the two edges.
- `data-rotating`: present while the autoplay runs.
- `data-waiting`: present while the autoplay is on, but something holds the slides.

CSS variables:

- `--carousel-slides-per-view` and `--carousel-gap`, from the props. Without the prop, a class can set them.
- `--carousel-progress`, with `progress`: the position in stops.
- `--carousel-autoplay-interval`, with a `Carousel.Autoplay`: the time of each slide.

## Notes

- The current slide is always the first slide of a stop. The last slides share one stop when more than one slide is in view. The buttons, the keys, the slide triggers, a swipe, `scrollTo` and `index` all give the same index there.
- When `index` is a slide that is not a stop, `onChange` and `bind:index` give the stop that holds it.
- `useCarouselContext(part?)` gives the context of the closest `Carousel.Root`, or throws. `getCarouselContext()` gives it, or `undefined`.
- The `reason` of a change is `next`, `previous`, `slide-trigger`, `keyboard`, `drag`, `scroll`, `autoplay`, `imperative-action`, `items-change` or `layout-change`.
- A touch, a wheel and a trackpad have the reason `scroll`: the browser moves the slides, and it does not tell which one it was.

```svelte
<Carousel.Root aria-label="Photos" slidesPerView={1.2} gap={12} bind:index>
	<Carousel.Viewport>...</Carousel.Viewport>
</Carousel.Root>
```
