<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import CollapsiblePanel from '../../collapsible/panel/collapsible-panel.svelte';
	import { useCollapsibleContext } from '../../collapsible/root/context.js';
	import { useReasoningContext } from '../root/context.js';
	import type { ReasoningContentProps } from '../types.js';

	/** The time in which a disclosure can change its height after a press. */
	const TOGGLE_TIME = 500;

	/**
	 * Reasoning.Content — the text of the reasoning, and the steps.
	 *
	 * It is a `Collapsible.Panel`, and the element that scrolls. While the run streams, it keeps
	 * its end in view as the text grows. When the user scrolls up, it stops; when the user comes
	 * back down to the end, it starts again. A press that opens a part of the text, such as a step,
	 * stops it too, and the pressed control stays in its place.
	 *
	 * It is not a live region: a screen reader does not read each new word. The status line of
	 * `Reasoning.Trigger` tells the progress.
	 */
	let {
		threshold = 8,
		onAtBottomChange,
		forceMount = true,
		children,
		element: elementProp = $bindable(),
		...restProps
	}: ReasoningContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const reasoning = useReasoningContext('Reasoning.Content');
	const collapsible = useCollapsibleContext();

	function setAtBottom(next: boolean) {
		if (reasoning.atBottom === next) return;
		reasoning.setAtBottom(next);
		onAtBottomChange?.(next);
	}

	function distanceToBottom(node: HTMLElement) {
		return node.scrollHeight - node.scrollTop - node.clientHeight;
	}

	// The follow of the connected element: an open content shows the end of the text again.
	let refollow: ((newRun?: boolean) => void) | null = null;

	if (browser) {
		$effect(() => {
			const node = element;
			if (!node) return;
			return untrack(() => connect(node));
		});
		// A content that opens, or a new run, shows the end of the text again.
		let wasOpen = false;
		let wasStreaming = false;
		$effect(() => {
			const open = reasoning.open;
			const streaming = reasoning.streaming;
			untrack(() => {
				const newRun = streaming && !wasStreaming;
				if (newRun || (open && !wasOpen)) refollow?.(newRun);
				wasOpen = open;
				wasStreaming = streaming;
			});
		});
	}

	/**
	 * Follows the size of the text and the scroll of the user, until the element goes.
	 *
	 * The observers only ask for a frame: many new words in one frame give one scroll. A
	 * `MutationObserver` sees new text, and a `ResizeObserver` on the content sees a change of
	 * layout, such as an image that loads.
	 */
	function connect(node: HTMLElement) {
		let frame = 0;
		let lastTop = node.scrollTop;
		let lastMax = maxTop();
		let lastHeight = node.scrollHeight;
		// Why the follow stopped: the user moved up, or opened a step to read it.
		let stop: 'scroll' | 'press' | null = null;
		// How far the user moved the view up from where the follow had it. New text below does not
		// count. The follow keeps a move that is too small to stop it, thus the next one adds to it.
		let lifted = 0;
		// Runs while the smooth scroll of a jump is on its way: `land` ends the jump.
		let glide: ReturnType<typeof setTimeout> | undefined;
		// A wheel listener that is not passive, only during a jump: the browser then runs `onInput`
		// before it scrolls for the wheel.
		const holdWheel = () => {};
		// The user pressed a control, or moved up, in this run: see `reading`.
		let touched = false;
		// The last press on a disclosure. `place` is where its control was, until the user moves on.
		// `wait` runs while the panel opens or closes, and the follow waits with it. `undo` is a press
		// that takes back the one before while the follow is on.
		type Press = {
			control: Element;
			wasOpen: boolean;
			place: number | null;
			undo: boolean;
			wait?: ReturnType<typeof setTimeout>;
		};
		let press: Press | null = null;
		let observed: Element | null = null;

		// After a change of size, the layout can have moved the position: a clamp, or the scroll
		// anchoring of the browser. The scroll events of the user came before the layout.
		const resize = new ResizeObserver(() => {
			readPosition();
			schedule();
		});
		// A removed part, such as the jump button, can move the position up by itself. The scroll
		// event of that move comes later: new text before it would make it look like one of the user.
		const mutation = new MutationObserver((records) => {
			if (records.some((record) => record.removedNodes.length) && maxTop() < lastMax) {
				readPosition();
			}
			schedule();
		});
		mutation.observe(node, { childList: true, subtree: true, characterData: true });

		function maxTop() {
			return node.scrollHeight - node.clientHeight;
		}

		function readPosition() {
			lastTop = node.scrollTop;
			lastMax = maxTop();
			lastHeight = node.scrollHeight;
		}

		// At once, also on a content with `scroll-behavior: smooth`: a smooth scroll that starts
		// again at each new word stays behind the end.
		function scrollNow(top: number) {
			node.scrollTo({ top, behavior: 'instant' });
			readPosition();
		}

		function pin() {
			scrollNow(lifted ? maxTop() - lifted : node.scrollHeight);
		}

		// No scroll event for this long: the smooth scroll is at its end, or the browser stopped it.
		function waitForGlide() {
			clearTimeout(glide);
			glide = setTimeout(land, 100);
		}

		// The jump ends at the end of the text, also when the run ended on its way.
		function land() {
			if (glide === undefined) return;
			clearTimeout(glide);
			glide = undefined;
			node.removeEventListener('wheel', holdWheel);
			if (!stop && press?.wait === undefined) pin();
			schedule();
		}

		function follow() {
			stop = null;
			setAtBottom(true);
		}

		/** The text below the view. The button that a stop brings is not text of the run. */
		function hiddenBelow() {
			const jump = node.querySelector<HTMLElement>('[data-reasoning-jump-to-latest]');
			return distanceToBottom(node) - (jump?.offsetHeight ?? 0);
		}

		/** The place of an element from the top of the content. */
		function placeOf(element: Element) {
			return element.getBoundingClientRect().top - node.getBoundingClientRect().top;
		}

		/** How far the pressed control is from its place, while it has one. */
		function drift() {
			if (press?.place == null || !press.control.isConnected) return 0;
			const moved = placeOf(press.control) - press.place;
			return Math.abs(moved) < 1 ? 0 : moved;
		}

		function keepPlace() {
			const moved = drift();
			if (moved) scrollNow(node.scrollTop + moved);
		}

		function letGo() {
			clearTimeout(press?.wait);
			press = null;
		}

		function isOpen(control: Element) {
			return (
				control.getAttribute('aria-expanded') === 'true' ||
				control.matches('details[open] > summary')
			);
		}

		/**
		 * The panel did its change. A step that opened stops the follow, also with nothing below:
		 * the next steps would push it out of the view.
		 */
		function settle() {
			if (press?.wait === undefined) return;
			clearTimeout(press.wait);
			press.wait = undefined;
			const { control, wasOpen, undo } = press;
			const opened = isOpen(control);
			const panel = node.ownerDocument.getElementById(control.getAttribute('aria-controls') ?? '');
			// A press that opened and closed nothing in the content changes nothing for the follow.
			if ((opened === wasOpen && control.isConnected) || (panel && !node.contains(panel))) letGo();
			else if (opened) stop = 'press';
			// A step that closed keeps the follow while the end is in view, or when it closed again
			// before it was open: the text that is out of view came while the follow waited.
			else if (stop !== 'scroll') {
				if (undo || hiddenBelow() <= threshold) follow();
				else stop = 'press';
			}
			schedule();
		}

		// A press, a wheel or a key: the user moves on. Not a second press on the same control,
		// which `onClick` reads against the first one.
		function onInput(event: Event) {
			// The user takes over a smooth jump. Firefox loses a key or a wheel while the smooth scroll
			// runs, thus a move ends it first. Then the follow waits to see what the input does.
			if (glide !== undefined) {
				scrollNow(node.scrollTop - 1);
				waitForGlide();
			}
			const { key } = event as KeyboardEvent;
			const presses = event.type === 'pointerdown' || key === 'Enter' || key === ' ';
			if (presses && press?.wait !== undefined && press.control.contains(event.target as Node)) {
				return;
			}
			settle();
			press = null;
		}

		function onClick(event: Event) {
			const target = event.target as Element;
			const pressed = target.closest('button, a[href], summary, [aria-expanded]');
			// A control around the content, such as an open part of the page, is not a part of it.
			if (!pressed || !node.contains(pressed)) return;
			touched = true;
			const control = target.closest('[aria-expanded], summary');
			// A popup takes no room in the content.
			if (!control || !reasoning.streaming || !node.contains(control)) return;
			if (control.matches('[aria-haspopup]:not([aria-haspopup="false"])')) return;
			const undo = press?.wait !== undefined && press.control === control && stop === null;
			letGo();
			const wait = setTimeout(settle, TOGGLE_TIME);
			press = { control, wasOpen: isOpen(control), place: placeOf(control), undo, wait };
		}

		function update() {
			frame = 0;
			// The content element of the panel comes and goes with the open state.
			const content = node.firstElementChild;
			if (content !== observed) {
				if (observed) resize.unobserve(observed);
				if (content) resize.observe(content);
				observed = content;
			}
			keepPlace();
			if (press?.wait !== undefined) return;
			// After a press, the position alone does not start the follow again.
			if (stop === 'press') return setAtBottom(hiddenBelow() <= threshold);
			if (glide !== undefined) return;
			if (reasoning.streaming && reasoning.atBottom) return pin();
			const distance = distanceToBottom(node);
			// After a scroll up, with nothing below there is nothing to read up there.
			if (stop && distance > 1) return;
			stop = null;
			setAtBottom(distance <= threshold);
		}

		function schedule() {
			if (!frame) frame = requestAnimationFrame(update);
		}

		// Only a move up of the user stops the follow. A smooth scroll to the end goes down in
		// steps, and each step is not at the end yet.
		function onScroll() {
			// A shorter text, or a taller element, moves the position up by itself. A taller element
			// moves it to the end of the text that was read last, or not as far, also when new text
			// came before this event. A position above that end is a move of the user.
			const top = node.scrollTop;
			const readEnd = lastHeight - node.clientHeight;
			const clamped =
				node.scrollHeight < lastHeight
					? maxTop() < lastMax
					: readEnd < lastMax && top >= readEnd - 1;
			const distance = distanceToBottom(node);
			if (glide !== undefined) waitForGlide();
			if (!clamped) lifted = Math.max(0, Math.min(lifted + lastTop - top, distance));
			// A scroll that moved the pressed control gave it a new place. The scroll anchoring of the
			// browser does not move it.
			if (top !== lastTop && drift()) press!.place = null;
			// While the text streams, a step inside the threshold counts too. A move up that leaves
			// nothing below is the bounce of a touch screen. A move of 1 px is noise, and a zoom can
			// round it up, such as to 1.25 px.
			const near = Math.max(threshold, 1);
			const margin = reasoning.streaming ? 1.5 : near;
			const up = reasoning.streaming ? lifted : distance;
			if (!clamped && top < lastTop && distance > margin && up > margin) {
				stop = 'scroll';
				touched = true;
				setAtBottom(false);
			} else if (distance <= near) {
				// A move down of the user starts the follow again. The position alone does it after
				// a scroll up only at the very end, and never after a press.
				if (top > lastTop || !stop || (stop === 'scroll' && distance <= 1)) follow();
			}
			readPosition();
		}
		node.addEventListener('scroll', onScroll, { passive: true });
		// Before the click of the press opens or closes the panel.
		node.addEventListener('click', onClick, { capture: true });
		const inputs = ['pointerdown', 'wheel', 'keydown'] as const;
		for (const type of inputs) node.addEventListener(type, onInput, { passive: true });

		const disconnect = reasoning.connectScroller({
			get element() {
				return node;
			},
			jumpToLatest() {
				letGo();
				lifted = 0;
				// With the scroll behavior of the content: the user asked for this move.
				node.scrollTop = node.scrollHeight;
				if (distanceToBottom(node) > 1) {
					node.addEventListener('wheel', holdWheel, { passive: false });
					waitForGlide();
				}
				readPosition();
				follow();
			},
			get reading() {
				const selection = node.ownerDocument.getSelection();
				const selected =
					!!selection &&
					!selection.isCollapsed &&
					(node.contains(selection.anchorNode) || node.contains(selection.focusNode));
				return touched || selected;
			}
		});

		refollow = (newRun) => {
			if (newRun) touched = false;
			letGo();
			land();
			lifted = 0;
			follow();
			schedule();
		};
		refollow();

		return () => {
			refollow = null;
			letGo();
			clearTimeout(glide);
			node.removeEventListener('wheel', holdWheel);
			if (frame) cancelAnimationFrame(frame);
			resize.disconnect();
			mutation.disconnect();
			node.removeEventListener('scroll', onScroll);
			node.removeEventListener('click', onClick, { capture: true });
			for (const type of inputs) node.removeEventListener(type, onInput);
			disconnect();
			setAtBottom(true);
		};
	}
</script>

<!-- `overflow-anchor`: while the end stays in view, the follow moves the position. The scroll
anchoring of the browser would move it up when a block above gets shorter, which looks like a scroll
of the user. -->
<CollapsiblePanel
	{...restProps}
	bind:element={() => element, (node) => (elementProp = element = node ?? null)}
	{forceMount}
	{children}
	style={reasoning.streaming && reasoning.atBottom
		? `overflow-anchor: none;${restProps.style ?? ''}`
		: restProps.style}
	role="region"
	aria-labelledby={collapsible.triggerId}
	tabindex={0}
	data-reasoning-content="true"
	data-streaming={reasoning.streaming || undefined}
	data-at-bottom={reasoning.atBottom || undefined}
/>
