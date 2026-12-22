export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Alignment = 'start' | 'end';
export type Placement = Side | `${Side}-${Alignment}`;
export type Axis = 'x' | 'y';

export type Rect = { x: number; y: number; width: number; height: number };
export type SideObject = Record<Side, number>;
export type ClientRectObject = Rect & SideObject;

/**
 * An anchor that is not an element: an object that gives a rect in viewport coordinates.
 * `contextElement` is the element whose scroll ancestors the automatic updates watch.
 */
export interface VirtualElement {
	getBoundingClientRect(): ClientRectObject;
	getClientRects?(): Array<ClientRectObject> | DOMRectList;
	contextElement?: Element;
}

export type ReferenceElement = Element | VirtualElement;

/** The geometry of the offset parent of the panel, read one time for each pass. */
export type Frame = {
	/** Scale of the offset parent. `1` when the offset parent is the window. */
	sx: number;
	sy: number;
	/** Scroll of the offset parent. */
	sl: number;
	st: number;
	/** Origin of the offset parent in the coordinates of the panel. */
	ox: number;
	oy: number;
	/** Visual viewport offset, for WebKit. */
	vx: number;
	vy: number;
	/** Padding-box origin of the offset parent in the viewport. Undefined for the window. */
	left?: number;
	top?: number;
};

export type FlipEntry = { placement: Placement; overflows: number[] };

/** The state that the steps of one computation read and write. */
export type State = {
	reference: ReferenceElement;
	floating: HTMLElement;
	x: number;
	y: number;
	placement: Placement;
	initialPlacement: Placement;
	rtl: boolean;
	rects: { reference: Rect; floating: Rect };
	/** Written by `offset`. */
	offset?: { x: number; y: number; placement: Placement };
	/** Written by `flip`. */
	flip?: { index: number; overflows: FlipEntry[] };
	/** The axes on which `shift` is active. */
	shift?: { x: boolean; y: boolean };
	/** Written by `arrow`. */
	arrow?: { x?: number; y?: number; centerOffset: number; alignmentOffset?: number };
	/** Written by `size`. */
	availableWidth?: number;
	availableHeight?: number;
	/** Measurements kept between the steps. `size` clears them after it writes styles. */
	frame?: Frame;
	clips: Map<Element | null, Rect>;
	ancestors?: Element[];
};

/** Start the steps again, and keep the coordinates. */
export const RESET = 1;
/** Measure the elements again, then start the steps again. */
export const RESET_RECTS = 2;

/**
 * One step of a computation. It can change the coordinates and its own data. The result
 * starts the steps again: a placement to change to, `RESET_RECTS`, or `RESET`.
 */
export type Step = (state: State) => Placement | typeof RESET | typeof RESET_RECTS | void;
