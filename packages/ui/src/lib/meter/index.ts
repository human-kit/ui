export * as Meter from './index.parts.js';

export { default as MeterRoot } from './root/meter-root.svelte';
export { default as MeterLabel } from './label/meter-label.svelte';
export { default as MeterTrack } from './track/meter-track.svelte';
export { default as MeterIndicator } from './indicator/meter-indicator.svelte';
export { default as MeterSegment } from './segment/meter-segment.svelte';
export { default as MeterValue } from './value/meter-value.svelte';
export type {
	MeterRootProps,
	MeterLabelProps,
	MeterTrackProps,
	MeterIndicatorProps,
	MeterSegmentProps,
	MeterValueProps,
	MeterValueState
} from './types.js';
export {
	getMeterContext,
	setMeterContext,
	useMeterContext,
	type MeterContext,
	type MeterOrientation,
	type MeterStatus
} from './root/context.js';

import * as MeterParts from './index.parts.js';
export default MeterParts;
