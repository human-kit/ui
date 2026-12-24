import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { MeterContext, MeterOrientation, MeterStatus } from './root/context.js';

export type { MeterContext, MeterOrientation, MeterStatus } from './root/context.js';

type StyleProps = {
	/** The CSS class names of the element. */
	class?: string;
	/** The inline style of the element. It comes after the style that the component sets. */
	style?: string;
};

type DivAttributes = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'>;
type SpanAttributes = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class' | 'style'>;

export type MeterRootProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	| 'children'
	| 'class'
	| 'style'
	| 'id'
	| 'role'
	| 'aria-valuenow'
	| 'aria-valuemin'
	| 'aria-valuemax'
	| 'aria-valuetext'
> &
	StyleProps & {
		/** The value, between `min` and `max`. A value out of the range is held at the near end. */
		value: number;
		/**
		 * The start of the range.
		 * @default 0
		 */
		min?: number;
		/**
		 * The end of the range.
		 * @default 100
		 */
		max?: number;
		/** The end of the low part of the range. The default is `min`: there is no low part. */
		low?: number;
		/** The start of the high part of the range. The default is `max`: there is no high part. */
		high?: number;
		/**
		 * The best value. The part of the range that holds it is the best part: give `min` when less is
		 * better, and `max` when more is better. The default is the middle of the range.
		 */
		optimum?: number;
		/**
		 * The format of the value as text. Without it, the text is the position in the range as a
		 * percentage. Give the options of `Intl.NumberFormat` to show the value itself, in a unit.
		 */
		format?: Intl.NumberFormatOptions;
		/**
		 * Makes the text that a screen reader gets for the value. It gets the formatted text, the value
		 * and the status, which is `undefined` without `low`, `high` and `optimum`. Use it to tell the status in words, because a color does not reach everyone.
		 */
		getValueText?: (
			formattedValue: string,
			value: number,
			status: MeterStatus | undefined
		) => string;
		/** The text that a screen reader gets for the value. It wins over `getValueText`. */
		'aria-valuetext'?: string;
		/**
		 * The direction of the meter. It tells the indicator which side to fill from.
		 * @default 'horizontal'
		 */
		orientation?: MeterOrientation;
		/** The parts of the meter. */
		children?: Snippet;
		/** The id of the root element. The component makes one when you give none. */
		id?: string;
		/** The root element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
		/**
		 * The state of the meter. Use `bind:context` to read `percent`, `status` and `formattedValue`
		 * for a shape of your own, such as a gauge.
		 */
		context?: MeterContext;
	};

export type MeterLabelProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class' | 'style' | 'id'
> &
	StyleProps & {
		/** The name of the measurement. */
		children?: Snippet;
		/** The id of the label element. The component makes one when you give none. */
		id?: string;
	};

export type MeterTrackProps = DivAttributes &
	StyleProps & {
		/** The indicator, or the segments. */
		children?: Snippet;
	};

export type MeterIndicatorProps = DivAttributes &
	StyleProps & {
		/** Content inside the indicator. */
		children?: Snippet;
	};

export type MeterSegmentProps = DivAttributes &
	StyleProps & {
		/** The value at the start of the segment. */
		from: number;
		/** The value at the end of the segment. The segment is filled when the value reaches it. */
		to: number;
		/** Content inside the segment. */
		children?: Snippet;
	};

export type MeterValueState = {
	/** The value as text. */
	formattedValue: string;
	/** The value, held in the range. */
	value: number;
	/** How good the value is. It is `undefined` without `low`, `high` and `optimum`. */
	status: MeterStatus | undefined;
};

export type MeterValueProps = SpanAttributes &
	StyleProps & {
		/** The content in place of the formatted text. It gets the text, the value and the status. */
		children?: Snippet<[MeterValueState]>;
	};
