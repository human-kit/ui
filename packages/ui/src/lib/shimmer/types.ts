import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

export type { ShimmerContext } from './root/context.js';

export type ShimmerRootProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class' | 'role' | 'aria-live' | 'aria-atomic'
> & {
	/**
	 * The work runs. The sweep moves, `Shimmer.Status` cycles and `Shimmer.Elapsed` counts. When
	 * it goes off, the sweep ends its pass and stops, and `Shimmer.Elapsed` keeps its last value.
	 * @default true
	 */
	active?: boolean;
	/**
	 * The time of one pass of the sweep, in milliseconds. The root sets it as the
	 * `--shimmer-duration` CSS variable for your animation.
	 * @default 2000
	 */
	duration?: number;
	/** The text of the status: `Shimmer.Text`, `Shimmer.Status` and `Shimmer.Elapsed`. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The root element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};

export type ShimmerTextProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
	/** The text that the sweep moves over. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The text element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};

export type ShimmerStatusState = {
	/** The label on the screen. */
	label: string;
	/** The position of the label in `labels`. */
	index: number;
};

export type ShimmerStatusProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
	/** The labels to show one after the other, such as "Searching" and "Reading". */
	labels: string[];
	/**
	 * The time that each label stays on the screen, in milliseconds.
	 * @default 3000
	 */
	interval?: number;
	/**
	 * Goes back to the first label after the last one. Without it, the last label stays.
	 * @default true
	 */
	loop?: boolean;
	/** The content in place of the label. It gets the label and its position. */
	children?: Snippet<[ShimmerStatusState]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The status element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};

export type ShimmerElapsedState = {
	/** The whole seconds of the run. */
	seconds: number;
	/** The seconds as text, from `format`. */
	text: string;
	/** The run continues, and the value goes up each second. */
	active: boolean;
};

export type ShimmerElapsedProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class' | 'aria-hidden'
> & {
	/**
	 * The start of the run, as a `Date` or a time in milliseconds. Without it, the count starts
	 * when `active` comes on.
	 */
	startedAt?: Date | number;
	/**
	 * The end of the run, as a `Date` or a time in milliseconds. Give it with `startedAt` for a
	 * run that ended before the page loaded. Without it, the count stops when `active` goes off.
	 */
	endedAt?: Date | number;
	/**
	 * Makes the text from the whole seconds. Without it, the text is `12s`, `1m 5s` or `1h 2m`.
	 */
	format?: (seconds: number) => string;
	/** The content in place of the text. It gets the seconds, the text and the state of the run. */
	children?: Snippet<[ShimmerElapsedState]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The elapsed element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};
