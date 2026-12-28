---
title: Carousel
description: A set of slides that the browser scrolls, with snap, a loop, autoplay, thumbnails, fades from CSS, and only the visible slides in the page for a long list.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Pages from './demos/pages.svelte';
	import pagesSource from './demos/pages.svelte?highlight';
	import Sizes from './demos/sizes.svelte';
	import sizesSource from './demos/sizes.svelte?highlight';
	import Loop from './demos/loop.svelte';
	import loopSource from './demos/loop.svelte?highlight';
	import Autoplay from './demos/autoplay.svelte';
	import autoplaySource from './demos/autoplay.svelte?highlight';
	import Progress from './demos/progress.svelte';
	import progressSource from './demos/progress.svelte?highlight';
	import Fade from './demos/fade.svelte';
	import fadeSource from './demos/fade.svelte?highlight';
	import Coverflow from './demos/coverflow.svelte';
	import coverflowSource from './demos/coverflow.svelte?highlight';
	import Thumbnails from './demos/thumbnails.svelte';
	import thumbnailsSource from './demos/thumbnails.svelte?highlight';
	import Vertical from './demos/vertical.svelte';
	import verticalSource from './demos/vertical.svelte?highlight';
	import AutoHeight from './demos/auto-height.svelte';
	import autoHeightSource from './demos/auto-height.svelte?highlight';
	import Virtualized from './demos/virtualized.svelte';
	import virtualizedSource from './demos/virtualized.svelte?highlight';
	import api from './api.json';
</script>

# Carousel

`Carousel` shows a set of slides, with one or more of them in view. The browser scrolls the slides, thus a touch and a trackpad feel the same as in the rest of the page. The carousel adds the controls, the loop, the mouse drag and the names for a screen reader.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Carousel.Root` holds the index and the options. `Carousel.Viewport` is the scroll container, and each `Carousel.Item` in it is one slide. The other parts are optional, and you can put them at each place in the root.

```svelte
<script>
	import { Carousel } from '@human-kit/ui';
</script>

<Carousel.Root aria-label="Photos">
	<Carousel.Autoplay />
	<Carousel.Viewport>
		{#each photos as photo (photo.id)}
			<Carousel.Item><img src={photo.src} alt={photo.alt} /></Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<Carousel.Previous>Previous</Carousel.Previous>
	<Carousel.Next>Next</Carousel.Next>
	<Carousel.SlideTriggers />
	<Carousel.Status />
</Carousel.Root>
```

## Slides in view

`slidesPerView` is the number of slides in the viewport, and `gap` is the space between them. A fraction, such as `1.2`, shows a part of the next slide. `align` puts the current slide at the `start`, the `center` or the `end` of the viewport.

The two values are also CSS variables. For a number that changes with the screen, set `--carousel-slides-per-view` and `--carousel-gap` in a class of the root or of the viewport. A media query or a container query can change them. Do not give the props then: a prop is an inline style, and it wins.

The slides then have the right size in the HTML of the server, for each screen. But the server does not read CSS. Until the script runs, the number of slide triggers, `data-in-view` and the overflow attributes are the ones of one slide in view. The first layout of the script corrects them before its first paint. When the screen before that must be right too, give the number as `slidesPerView`, or hide the slide triggers until the script runs.

With `moveBy="page"`, the controls go to the next slides that are not in view. Give a number to go by that many slides.

A stop is a place where the slides come to rest. Without a loop, the last slides share one stop. With 9 slides and 3 in view, the last stop shows the slides 7, 8 and 9. The current slide is always the first slide of the current stop, here slide 7. It is the same after a button, a key, a slide trigger, a swipe and a change of `index`. Thus the last value of `Carousel.Status` can be less than the number of slides. In a loop that moves by one slide, each slide is a stop.

A swipe moves by one stop when the slides of a stop fill more than half of the viewport. This is one large slide or one page at a time. Smaller slides move freely, and a fast swipe goes over many of them. A flick of the mouse has the same rule, and no prop is necessary.

<Demo source={pagesSource}><Pages /></Demo>

## Slides of different sizes

Set `--carousel-slide-size` on the viewport or on one slide: `auto` is the size of the content, and a length is a fixed size. With `snap={false}`, the slides stay where the movement ends.

<Demo source={sizesSource}><Sizes /></Demo>

## Edges

The root and the viewport tell where there are more slides, with the names of `ScrollArea`:

- `data-overflow-x-start` and `data-overflow-x-end` are there while slides are hidden at that edge. Use them for a fade.
- `data-has-overflow-x` is there while the slides do not all fit. Without it, hide the controls.

A vertical carousel has the same names with `y`. A loop has slides on the two sides at each moment, thus the three attributes are always there.

```svelte
<Carousel.Root class="group" aria-label="Photos">
	<Carousel.Viewport
		class="data-overflow-x-end:mask-r-from-90% data-overflow-x-start:mask-l-from-90%"
	>
		...
	</Carousel.Viewport>
	<div class="hidden group-data-has-overflow-x:flex">
		<Carousel.Previous>Previous</Carousel.Previous>
		<Carousel.Next>Next</Carousel.Next>
	</div>
</Carousel.Root>
```

## Loop

With `loop`, the first slide comes after the last one, in the two directions. No slide is in the page two times. A loop needs slides that fill the viewport while one of them is out of it. With fewer slides, the carousel does not loop.

Give `count` when a part of the last slide shows before the first one. The server then puts that slide at its place.

<Demo source={loopSource}><Loop /></Demo>

## Autoplay

`Carousel.Autoplay` is the button that starts and stops the slides, and its presence turns the autoplay on. Put it before the viewport: a keyboard user must find it before the slides that move.

<Demo source={autoplaySource}><Autoplay /></Demo>

The slides wait while the mouse is over the carousel, while a finger or the mouse holds them, and while the browser tab is hidden. After the wait, the slide keeps the time that it still had. The autoplay stops when the user moves the slides, or when the keyboard focus comes to them. Give `stopOnInteraction={false}` to continue after that. It does not start for a user who asks for less motion.

The root has `data-rotating` while the slides change by themselves, and `--carousel-autoplay-interval` is the time of each slide. The current dot of this demo fills during that time, with an animation in CSS. The root has `data-waiting` while something holds the slides, and the animation pauses.

## Progress

With `progress`, the root has `--carousel-progress`: the position in stops, such as `1.5` between the second stop and the third one. It changes with the scroll. In a loop, it goes from the last stop to the number of stops, and starts again at `0` there.

Each `Carousel.SlideTrigger` then has `--carousel-current`, from `0` to `1`: how much it is the current one. A dot that stretches with the finger is then one line of CSS.

<Demo source={progressSource}><Progress /></Demo>

Without `progress`, the carousel writes nothing during a scroll.

## Fade and other effects

`--carousel-slide-progress` on each slide is the distance to its stop, in slides: `0` for the current slide, `1` for the next one, and `-1` for the previous one. It changes with the scroll, thus an effect follows the finger. It is there with `slideProgress`, and only on the slides near the viewport.

With `stacked`, the slides stay at one place, one above the other. A fade is then one line of CSS.

<Demo source={fadeSource}><Fade /></Demo>

The carousel does not use `transform` on a slide. You can use it for a scale or for a coverflow.

<Demo source={coverflowSource}><Coverflow /></Demo>

## Thumbnails

`Carousel.SlideTriggers` makes one `Carousel.SlideTrigger` for each stop. Its content can be a dot, a number or a small picture. When the group scrolls, it keeps the current slide trigger in view.

<Demo source={thumbnailsSource}><Thumbnails /></Demo>

For thousands of thumbnails, use a second carousel with `Carousel.VirtualItems`. Give it the index of the first one: `<Carousel.Root index={index} snap={false}>`.

## Vertical

`orientation="vertical"` scrolls on the vertical axis. The viewport then needs a height.

<Demo source={verticalSource}><Vertical /></Demo>

## Height of the content

With `autoHeight`, the viewport takes the height of the highest slide in view, also in the HTML of the server. In a page without scripts, each slide shows whole. Add a transition on `height` to animate the change.

This demo also has `tabs` on the slide triggers: they are a `tablist`, and each slide is the panel of its tab. Use it when each slide has a name that the user looks for.

<Demo source={autoHeightSource}><AutoHeight /></Demo>

## Virtualization

`Carousel.VirtualItems` keeps only the slides near the viewport in the page, for a list of thousands of items. Give each item to it, and give the `index` to `Carousel.Item`.

<Demo source={virtualizedSource}><Virtualized /></Demo>

- The slides can have different sizes. Each one measures itself when it comes. `estimateSize` gives the size of an item before that.
- `overscan` is the number of slides before and after the visible ones. Its default is the number of visible slides, plus one.
- The slide with the focus stays in the page until the focus leaves.
- `getKey` gives the key of an item. The default is its `id`. A stable key keeps the current slide at its place when items come before it.
- One flick goes 40 stops at most. A new flick continues from there.
- The length of the list has no limit from the browser. The scroll range is one million pixels at most, and it follows the slides when they are at rest.
- A search in the page of the browser finds only the slides that are in the page.

Do not use it for a list of less than some hundreds of slides. Put all of them in the page: the search of the browser then finds them, and the server renders them.

## State

`bind:index` reads and sets the current slide. When you set a slide that is not a stop, the carousel goes to the stop that holds it. It then gives you the index of that stop. A new layout can also change the stops, for example when more slides fit in the viewport. The reason is then `layout-change`.

`onChange` runs when the current slide changes, also while the slides move. `onChangeEnd` runs when they come to rest. The second argument tells the `reason`, such as `next`, `drag` or `autoplay`.

With `controlledIndex`, the index changes only when you change it. The slides go back when you do not accept a change.

`bind:context` gives `scrollTo(index)`, `next()` and `previous()`, with the state of the carousel. `scrollTo(index, { instant: true })` goes there without a movement.

## Usage guidelines

- Give the root a name with `aria-label`. Do not put the word "carousel" in it: a screen reader says it already.
- Use a carousel for content that a user can miss. Many users see only the first slide.
- Show a part of the next slide, or the controls. A user must see that there is more.
- The mouse can drag the slides. Without `loop`, a drag past the first or the last slide moves them a little, and they go back at the release. Give `mouseDrag={false}` when the user must select the text in them. Put `data-hk-swipe-ignore` on an element that has a drag of its own.

## Keyboard

| Key                                         | Result                                                         |
| ------------------------------------------- | -------------------------------------------------------------- |
| <kbd>Tab</kbd>                              | Goes to the viewport, to the content in view, and the controls |
| <kbd>ArrowRight</kbd>, <kbd>ArrowLeft</kbd> | On the viewport: the next or the previous slide                |
| <kbd>ArrowDown</kbd>, <kbd>ArrowUp</kbd>    | The same, when the carousel is vertical                        |
| <kbd>Home</kbd>, <kbd>End</kbd>             | The first or the last stop                                     |
| <kbd>Enter</kbd>, <kbd>Space</kbd>          | On a control: its action                                       |
| Arrow keys on `tabs`                        | The next or the previous slide, with the focus on its tab      |

In a right-to-left page, <kbd>ArrowLeft</kbd> goes to the next slide. The keys do nothing in a text field, or in a widget that uses them.

## Accessibility

- The root is a `region` with the role description "carousel". Each slide is a `group` with the role description "slide" and a name such as "2 of 5". The words follow the locale of `LocaleProvider`.
- The viewport is a polite live region: a screen reader reads the new slide. It is off while the autoplay runs.
- A slide out of the viewport is `inert`, thus the focus and a screen reader do not go into it. The slide that has the focus is not.
- `Carousel.Previous` and `Carousel.Next` stay in the tab order at an edge, with `aria-disabled`. The focus then stays on the button.
- Each movement is instant for a user who asks for less motion, and the autoplay does not start.
- In a loop, the first slides and the last ones can be in view together. The order of the screen is then not the order of the page. In a browser with `reading-flow`, the <kbd>Tab</kbd> key and a screen reader follow the screen. In the other browsers they follow the page. When the last slide is on the left of the first one, <kbd>Tab</kbd> then goes to the first slide before it. Each slide has its position in its name, such as "5 of 5". With one slide in view, there is no difference.
- `Carousel.Status` is not a live region, thus the position is not read two times.

## API reference

<ApiReference api={api} />
