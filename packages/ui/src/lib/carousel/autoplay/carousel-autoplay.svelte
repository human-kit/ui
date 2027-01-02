<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { on } from 'svelte/events';
	import { Button } from '../../button/index.js';
	import { browser, dev } from '../../internal/environment.js';
	import { CAROUSEL_PAUSE, CAROUSEL_PLAY, localize } from '../../internal/localized-strings.js';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselAutoplayProps } from '../types.js';

	/**
	 * Carousel.Autoplay — the button that starts and stops the autoplay.
	 *
	 * Its presence turns the autoplay on: a carousel that moves by itself needs a control to stop
	 * it. Put it before the viewport, thus a keyboard user finds it before the slides.
	 */
	let {
		interval = 5000,
		playing: playingProp = $bindable(),
		defaultPlaying = true,
		onPlayingChange,
		pauseOnHover = true,
		stopOnInteraction = true,
		children,
		element = $bindable(),
		onclick,
		...restProps
	}: CarouselAutoplayProps = $props();

	const playing = keptProp(
		() => [restProps.valueOf(), restProps],
		'playing',
		() => playingProp,
		(next) => (playingProp = next)
	);

	const carousel = useCarouselState('Carousel.Autoplay');

	let playingInternal = $state(untrack(() => playing.value ?? defaultPlaying));
	const isPlaying = $derived(playing.value ?? playingInternal);
	let hovered = $state(false);
	let focusHeld = $state(false);
	let hidden = $state(false);
	// The user pressed the button to start: the focus and the mouse that it needs do not stop it.
	let insisted = false;
	// Starts the timer again when the parent refused the change, or when the user has the slides.
	let turns = $state(0);

	const active = $derived(isPlaying && !carousel.disabled && carousel.count > 1);
	const rotating = $derived(
		active && !hidden && !focusHeld && !(pauseOnHover && hovered) && !carousel.held
	);

	// An effect does not run on the server. The autoplay waits there, for the script: a progress of
	// the current slide starts from zero, and does not go back to it.
	if (!browser) {
		// The server renders one time, thus the first values are the right ones.
		untrack(() => {
			carousel.autoplayInterval = interval;
			// The slides come after it, thus the root looks at their number.
			carousel.autoplayWaiting = isPlaying && !carousel.disabled;
		});
	}

	function setPlaying(next: boolean) {
		if (next === isPlaying) return;
		playingInternal = next;
		playing.value = next;
		onPlayingChange?.(next);
	}

	function turn() {
		if (carousel.busy) turns += 1;
		else if (carousel.canNext) carousel.step(1, { reason: 'autoplay' });
		else carousel.select(0, { reason: 'autoplay' });
		turns += 1;
	}

	// The time that the slide still has. A wait keeps it, and each new slide gets the whole interval.
	let left = 0;
	let timed: string | undefined;
	$effect(() => {
		const slide = [active, carousel.index, turns, interval].join();
		if (slide !== timed) left = interval;
		timed = slide;
		if (!rotating) return;
		const start = performance.now();
		const timer = setTimeout(turn, Math.max(0, left));
		return () => {
			clearTimeout(timer);
			left -= performance.now() - start;
		};
	});
	$effect(() => {
		carousel.autoplaying = rotating;
		carousel.autoplayWaiting = active && !rotating;
		return () => (carousel.autoplaying = carousel.autoplayWaiting = false);
	});
	$effect(() => {
		carousel.autoplayInterval = interval;
		return () => (carousel.autoplayInterval = undefined);
	});

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);

		// Read once: without a binding, the prop loses the element when the props change.
		const button = element;
		const root = button?.closest<HTMLElement>('[data-carousel-root]');
		if (dev && button && carousel.viewport) {
			const order = button.compareDocumentPosition(carousel.viewport);
			if (order & Node.DOCUMENT_POSITION_PRECEDING) {
				console.warn(
					'[Carousel.Autoplay]: Put this button before Carousel.Viewport. ' +
						'A keyboard user must find it before the slides that move.'
				);
			}
		}

		carousel.onInteract = () => {
			if (stopOnInteraction) setPlaying(false);
		};
		const enter = (event: PointerEvent) => {
			if (event.pointerType === 'mouse') hovered = !insisted;
		};
		const leave = () => {
			hovered = false;
			insisted = false;
		};
		const focus = (event: FocusEvent) => {
			const target = event.type === 'focusin' ? event.target : event.relatedTarget;
			const inside = target instanceof HTMLElement && !!root?.contains(target);
			const keyboard = inside && target !== button && shouldShowFocusVisible(target);
			if (keyboard && !insisted && stopOnInteraction) setPlaying(false);
			focusHeld = keyboard && !insisted;
			if (!inside) insisted = false;
		};
		const visibility = () => (hidden = document.hidden);
		visibility();
		root?.addEventListener('pointerenter', enter);
		root?.addEventListener('pointerleave', leave);
		// `on`: Chromium sends `focusout` while Svelte removes the focused element, and a native
		// listener would write state inside that update.
		const offFocus = root ? [on(root, 'focusin', focus), on(root, 'focusout', focus)] : [];
		// Firefox and WebKit send no `focusout` for a focused element that leaves the page.
		const removals = new MutationObserver(() => {
			if (focusHeld && !root?.matches(':focus-within')) focusHeld = false;
		});
		if (root) removals.observe(root, { childList: true, subtree: true });
		document.addEventListener('visibilitychange', visibility);
		return () => {
			carousel.onInteract = null;
			root?.removeEventListener('pointerenter', enter);
			root?.removeEventListener('pointerleave', leave);
			offFocus.forEach((off) => off());
			removals.disconnect();
			document.removeEventListener('visibilitychange', visibility);
		};
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (event.defaultPrevented) return;
		insisted = !isPlaying;
		hovered = focusHeld = false;
		setPlaying(!isPlaying);
	}
</script>

<Button.Root
	aria-label={localize(carousel.locale, isPlaying ? CAROUSEL_PAUSE : CAROUSEL_PLAY)}
	{...restProps}
	bind:element
	disabled={carousel.disabled}
	data-carousel-autoplay="true"
	data-playing={isPlaying || undefined}
	data-rotating={rotating || undefined}
	data-waiting={(active && !rotating) || undefined}
	onclick={handleClick}
>
	{@render children?.({ playing: isPlaying })}
</Button.Root>
