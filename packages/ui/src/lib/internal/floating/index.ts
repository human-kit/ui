// The positioning code of the floating components. Parts of it are adapted from the MIT licensed
// `@floating-ui` packages: see THIRD-PARTY-NOTICES.txt.
export { arrow } from './arrow.js';
export { autoUpdate } from './auto-update.js';
export { computePosition } from './compute.js';
export { flip } from './flip.js';
export { getOverflowAncestors } from './measure.js';
export { offset } from './offset.js';
export { detectOverflow, type OverflowOptions } from './overflow.js';
export { limitShift, shift, type ShiftOptions } from './shift.js';
export { size, type SizeOptions } from './size.js';
export type {
	ClientRectObject,
	Placement,
	Rect,
	ReferenceElement,
	Side,
	State,
	Step,
	VirtualElement
} from './types.js';
