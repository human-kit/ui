---
title: Motion
description: How to animate the parts of @human-kit/ui that open and close — the data attributes, CSS transitions, keyframe animations, reduced motion, and recommended times.
---

# Motion

The parts that open and close have no motion of their own. They show their state in data attributes, and you write the motion in CSS. When a part closes, it stays in the DOM until its motion ends.

This page is for `Popover`, `Menu`, `Select`, `ComboBox`, `Autocomplete`, `Mention`, `Tooltip`, `Toast`, `Dialog`, `Drawer`, and the date, time and color pickers. All of them use the same four attributes.

## The attributes

| Attribute             | When it is on the element                                        |
| --------------------- | ---------------------------------------------------------------- |
| `data-starting-style` | The first painted frame after the part opens, and no other frame. |
| `data-ending-style`   | From the start of the close until the element goes away.         |
| `data-entering`       | From the open until the enter motion ends.                       |
| `data-exiting`        | From the start of the close until the element goes away.         |

`data-ending-style` and `data-exiting` are on the element at the same time. Use the pair that makes your CSS easy to read.

## A transition

Use a transition for most parts. Give the hidden state to `data-starting-style` and to `data-ending-style`:

```css
.popover {
	transition:
		opacity 150ms cubic-bezier(0.23, 1, 0.32, 1),
		scale 150ms cubic-bezier(0.23, 1, 0.32, 1);
	transform-origin: var(--transform-origin);
}

.popover[data-starting-style],
.popover[data-ending-style] {
	opacity: 0;
	scale: 0.97;
}

.popover[data-ending-style] {
	transition-duration: 100ms;
}
```

The same with Tailwind CSS:

```svelte
<Popover.Content
	class="origin-(--transform-origin) transition-[opacity,scale] duration-150
	       data-starting-style:scale-97 data-starting-style:opacity-0
	       data-ending-style:scale-97 data-ending-style:opacity-0
	       data-ending-style:duration-100"
/>
```

The transition starts in the frame that paints the hidden state. You do not need `requestAnimationFrame`, a timer, or `@starting-style`.

A transition can also turn back. If the user opens the part again during its exit, the part goes back from its current position. It does not go to the end of the exit first.

You can write the same transition on `data-entering` and `data-exiting`. If a transition is the only motion of the element, `data-entering` goes away after the first frame, thus the transition can start.

## A keyframe animation

Use an animation when the motion has more than two states. Write it on `data-entering` and on `data-exiting`, because these attributes stay until the animation ends:

```css
.panel[data-entering] {
	animation: panel-in 200ms cubic-bezier(0.23, 1, 0.32, 1);
}

.panel[data-exiting] {
	animation: panel-in 120ms cubic-bezier(0.23, 1, 0.32, 1) reverse forwards;
}

@keyframes panel-in {
	from {
		opacity: 0;
		translate: 0 1rem;
	}
}
```

An animation cannot turn back. If the user opens the part again during its exit, the animation starts from its first frame.

## No motion

If the element has no transition and no animation, a close removes it before the next paint. Thus the content that takes its place does not show next to it.

Remove the motion where the user does not expect it:

- **A tooltip in a group.** `data-instant` is on `Tooltip.Content` when the tooltip shows with no delay. Put `transition: none` and `animation: none` under it.
- **A surface that a key opens.** A person who uses the keyboard opens a menu or a command list many times. Show it with no enter motion.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, keep the change of opacity and remove the movement and the scale.

```css
@media (prefers-reduced-motion: reduce) {
	.popover {
		scale: 1 !important;
	}
}
```

## Recommended times

These values are a start point. The demos of this site use them for the parts that open and close.

| Part                         | Enter  | Exit                              | Motion                                        |
| ---------------------------- | ------ | --------------------------------- | --------------------------------------------- |
| Press                        | 0 ms   | 100 ms                            | Color                                         |
| Hover                        | 150 ms | 150 ms                            | Color                                         |
| Tooltip                      | 125 ms | 80 ms                             | Opacity. 0 ms under `data-instant`.           |
| Popover, select, preview     | 150 ms | 100 ms                            | Opacity, and scale 0.97 from the trigger      |
| Menu, menu bar               | 0 ms   | 100 ms                            | Opacity                                       |
| Command list, keyboard       | 0 ms   | 0 ms                              | None                                          |
| Dialog, alert dialog         | 200 ms | 120 ms                            | Opacity, and scale 0.97 from the center       |
| Drawer                       | 300 ms | 300 ms × the strength of the swipe | Translation                                   |
| Accordion, collapsible       | 200 ms | 150 ms                            | Height                                        |
| Tab indicator, switch thumb  | 150 ms | 150 ms                            | Translation. 0 ms from a key.                 |
| Calendar view                | 150 ms | 0 ms                              | Opacity. 0 ms from a key.                     |
| Reorder, drop                | 200 ms | 200 ms                            | Translation                                   |
| Chart                        | 0 ms   | 0 ms                              | None                                          |

Use `cubic-bezier(0.23, 1, 0.32, 1)` for all of them, and `cubic-bezier(0.32, 0.72, 0, 1)` for the drawer. Do not use a curve that starts slowly, such as `ease-in`: the part then seems to answer late.

For the exit of a drawer, set a minimum time:

```css
.drawer[data-ending-style] {
	transition-duration: max(120ms, calc(var(--drawer-swipe-strength, 1) * 300ms));
}
```

`--drawer-swipe-strength` becomes smaller when the finger moves faster. The minimum keeps the exit visible after a very fast swipe.
