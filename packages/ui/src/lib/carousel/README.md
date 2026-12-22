# Carousel

## Description

`Carousel` shows a set of slides, with one or more of them in view. The browser scrolls the slides, and CSS scroll snap stops them. The carousel adds the controls, a mouse drag, a loop, autoplay and virtualization. It has no styles of its own.

## Anatomy

- `Carousel.Root`
- `Carousel.Autoplay`
- `Carousel.Viewport`
- `Carousel.Item`
- `Carousel.VirtualItems`
- `Carousel.Previous`
- `Carousel.Next`
- `Carousel.SlideTriggers`
- `Carousel.SlideTrigger`
- `Carousel.Status`

```svelte
<Carousel.Root aria-label="Photos">
	<Carousel.Viewport>
		{#each photos as photo (photo.id)}
			<Carousel.Item><img src={photo.src} alt={photo.alt} /></Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<Carousel.Previous>Previous</Carousel.Previous>
	<Carousel.Next>Next</Carousel.Next>
	<Carousel.SlideTriggers />
</Carousel.Root>
```

## Usage guidelines

- Set `--carousel-slides-per-view` and `--carousel-gap` in CSS on the root or on the viewport for a layout that changes with the screen.
- Put `Carousel.Autoplay` before the viewport.
- Use `Carousel.VirtualItems` for thousands of slides. For a short list, put all of the slides in the page.
- Use `stacked` with `--carousel-slide-progress` for a fade, and `slideProgress` for a scale or a coverflow.
- Use `data-overflow-x-start` and `data-overflow-x-end` for a fade at an edge, and `data-has-overflow-x` to show the controls.
- Give `count` for a loop on the server, and for a part before the viewport that shows the number of slides.

## The engine

- A touch, a wheel and a trackpad are the native scroll of the browser. The carousel does not write the scroll offset during it.
- A mouse drag, the controls and the end of an interrupted movement use one spring. It starts from the current position and speed.
- A loop moves a slide to the other side with `order`, in a scroll range of one million pixels. No slide is a copy, and no slide has a `transform`.
- In a loop, a virtual list and a stack, the viewport snaps to empty elements, not to the slides. They do not move during a scroll. Thus the browser always finds the correct stop.
- One flick goes 40 stops at most in these layouts. `scroll-margin` on a slide has no effect there.
- `Carousel.VirtualItems` has the code of a virtual list. A carousel without it does not load that code.
- The range follows the slides at rest. The same range holds a virtual list, thus the longest element of a browser is not a limit.

## Accessibility

- The root is a `region` with the role description "carousel", and each slide is a `group` with the role description "slide".
- With `tabs`, the slide triggers are a `tablist`, and the slides are its panels.
- The viewport is a polite live region. It is off while the autoplay runs.
- A slide out of the viewport is `inert`, but not the slide with the focus.
- In a loop, the order of the screen can be different from the order of the page. `reading-flow` corrects the focus and a screen reader, in a browser that has it.
- Each movement is instant when the user asks for less motion, and the autoplay does not start.
