import { getContext, setContext } from 'svelte';
import type { MeterStatus } from './meter-utils.js';

const KEY = Symbol('meter');

export type MeterOrientation = 'horizontal' | 'vertical';

export type MeterContext = {
	/** The id of the root element. */
	id: string;
	/** The value, held in the range. */
	value: number;
	min: number;
	max: number;
	/** The position in the range, from 0 to 100. */
	percent: number;
	/** How good the value is. It is `undefined` without `low`, `high` and `optimum`. */
	status: MeterStatus | undefined;
	orientation: MeterOrientation;
	/** The value as text, for the user. */
	formattedValue: string;
	/** The text a screen reader gets for the value. */
	valueText: string;
	/** The ids of the registered labels, for `aria-labelledby`. */
	labelledBy: string | undefined;
	/** Registers a label id; the returned function unregisters it. */
	registerLabel: (id: string) => () => void;
};

export function setMeterContext(context: MeterContext) {
	setContext(KEY, context);
}

export function getMeterContext(): MeterContext | undefined {
	return getContext<MeterContext | undefined>(KEY);
}

export function useMeterContext(part = 'Meter'): MeterContext {
	const context = getMeterContext();
	if (!context) throw new Error(`${part} must be used within Meter.Root.`);
	return context;
}

export type { MeterStatus };
