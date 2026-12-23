# Carousel Autoplay

## API reference

### Carousel.Autoplay

Name: `Carousel.Autoplay`  
Description: The button that starts and stops the autoplay. Its presence turns the autoplay on.

| Prop                | Type                                | Default     | Description                                                             |
| ------------------- | ----------------------------------- | ----------- | ----------------------------------------------------------------------- |
| `interval`          | `number`                            | `5000`      | The time that each slide stays, in milliseconds.                        |
| `playing`           | `boolean`                           | `undefined` | The slides change by themselves. Bindable.                              |
| `defaultPlaying`    | `boolean`                           | `true`      | Starts the autoplay at the mount.                                       |
| `onPlayingChange`   | `(playing: boolean) => void`        | `undefined` | The autoplay started or stopped.                                        |
| `pauseOnHover`      | `boolean`                           | `true`      | Holds the slides while the mouse is over the carousel.                  |
| `stopOnInteraction` | `boolean`                           | `true`      | Stops when the user moves the slides, or when the keyboard focus comes. |
| `children`          | `Snippet<[{ playing }]>`            | `undefined` | The content of the button.                                              |
| `class`             | `string`                            | `undefined` | The CSS class names of the element.                                     |
| `element`           | `HTMLButtonElement \| null`         | `undefined` | The element. Use `bind:element` to read it.                             |
| `...restProps`      | `HTMLAttributes<HTMLButtonElement>` | `-`         | Other attributes go to the `<button>`.                                  |

Data attributes: `data-playing` (the user wants the autoplay), `data-rotating` (it runs at this moment) and `data-waiting` (it is on, but something holds the slides).

The root also has `data-rotating` and `data-waiting`, with `--carousel-autoplay-interval` for an animation of the time.

## Notes

- Put it before the viewport: a keyboard user must find it before the slides that move.
- It does not start when the user asks for less motion.
- It waits for the mouse, a finger, the focus and a hidden tab. After the wait, the slide keeps the time that it still had.
- At the last slide without a loop, it goes back to the first one.
