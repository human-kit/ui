import { getNumberFormat } from '../../internal/intl-cache.js';
import { decimalPlaces, roundToPrecision } from '../../internal/number-precision.js';
export type NumberFieldStep = number | 'any';

export type NumberParseResult =
	| { kind: 'empty'; value: null }
	| { kind: 'partial'; value: number | null }
	| { kind: 'invalid'; value: null }
	| { kind: 'valid'; value: number };

const bidiControlPattern = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const whitespacePattern = /[\s\u00a0\u202f]/g;
const numericPartPattern = /^(integer|group|decimal|fraction|minusSign|plusSign)$/;

// Frozen, so that the cache of formatters finds them without serializing them.
const PARTS_OPTIONS: Intl.NumberFormatOptions = Object.freeze({
	useGrouping: true,
	signDisplay: 'always'
});
const PERCENT_OPTIONS: Intl.NumberFormatOptions = Object.freeze({ style: 'percent' });
const DIGIT_OPTIONS: Intl.NumberFormatOptions = Object.freeze({ useGrouping: false });

function getRuntimeLocale(): string | undefined {
	if (typeof navigator === 'undefined') return undefined;
	return navigator.language;
}

function createFormatter(
	locale: string | undefined,
	options: Intl.NumberFormatOptions | undefined
) {
	try {
		return getNumberFormat(locale, options);
	} catch {
		return getNumberFormat(locale);
	}
}

function createLiteralPercentFormatterOptions(
	locale: string | undefined,
	options: Intl.NumberFormatOptions | undefined
): Intl.NumberFormatOptions | undefined {
	if (!options || options.style !== 'percent') return options;

	const {
		style: _style,
		currency: _currency,
		currencyDisplay: _currencyDisplay,
		currencySign: _currencySign,
		unit: _unit,
		unitDisplay: _unitDisplay,
		...decimalOptions
	} = options;

	const resolvedPercentOptions = createFormatter(locale, options).resolvedOptions();

	return {
		...decimalOptions,
		minimumFractionDigits:
			decimalOptions.minimumFractionDigits ?? resolvedPercentOptions.minimumFractionDigits,
		maximumFractionDigits:
			decimalOptions.maximumFractionDigits ?? resolvedPercentOptions.maximumFractionDigits
	};
}

function acceptsPercentFractions(
	locale: string | undefined,
	options: Intl.NumberFormatOptions | undefined
): boolean {
	return options?.style === 'percent' && getFormatterMaximumFractionDigits(locale, options) > 0;
}

function getFormatterMaximumFractionDigits(
	locale: string | undefined,
	options: Intl.NumberFormatOptions | undefined
): number {
	return (
		createFormatter(locale, createLiteralPercentFormatterOptions(locale, options)).resolvedOptions()
			.maximumFractionDigits ?? 0
	);
}

/** The digits of the locale, each with its ASCII digit. */
function getLocalizedDigits(locale: string | undefined): string[][] {
	const formatter = getNumberFormat(locale, DIGIT_OPTIONS);
	const digits: string[][] = [];
	for (let index = 0; index <= 9; index += 1) {
		digits.push([formatter.format(index), String(index)]);
	}
	return digits;
}

function getNumberSymbols(locale: string | undefined) {
	const symbols: Record<string, string> = {
		decimal: '.',
		group: ',',
		minusSign: '-',
		plusSign: '+',
		percentSign: '%'
	};
	const formatter = getNumberFormat(locale, PARTS_OPTIONS);
	for (const part of [
		...getNumberFormat(locale, PERCENT_OPTIONS).formatToParts(1),
		...formatter.formatToParts(1),
		...formatter.formatToParts(-12345.6)
	]) {
		if (part.type in symbols) symbols[part.type] = part.value;
	}
	return symbols;
}

function formatLiteralPercentValue(
	value: number,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions
): string {
	const decimalText = createFormatter(
		locale,
		createLiteralPercentFormatterOptions(locale, formatOptions)
	).format(value);
	let insertedNumber = false;

	return getNumberFormat(locale, PERCENT_OPTIONS)
		.formatToParts(1)
		.map((part) => {
			if (!numericPartPattern.test(part.type) || part.type.endsWith('Sign')) return part.value;
			if (insertedNumber) return '';
			insertedNumber = true;
			return decimalText;
		})
		.join('');
}

function hasUnsupportedAlphabeticCharacters(
	input: string,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): boolean {
	if (!/\p{L}/u.test(input)) return false;

	let stripped = input;
	// The literal parts of the format (a currency, a unit) are letters that the input may hold.
	const formatter = createFormatter(locale, formatOptions);
	for (const part of [...formatter.formatToParts(-12345.6), ...formatter.formatToParts(12345.6)]) {
		if (!numericPartPattern.test(part.type) && part.value) {
			stripped = stripped.replaceAll(part.value, '');
		}
	}
	for (const [localizedDigit] of getLocalizedDigits(locale)) {
		stripped = stripped.replaceAll(localizedDigit, '');
	}

	return /\p{L}/u.test(stripped);
}

function normalizeLocalizedNumber(input: string, locale: string | undefined): string {
	const symbols = getNumberSymbols(locale);
	let normalized = input
		.replace(bidiControlPattern, '')
		.trim()
		// Full-width digits (U+FF10–U+FF19), common with Japanese IME input, are valid decimal
		// digits (Unicode Nd) that never appear in the locale digit map — map them to ASCII early.
		.replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0));

	const isAccountingNegative = normalized.includes('(') && normalized.includes(')');

	normalized = normalized.replace(whitespacePattern, '');

	for (const [localizedDigit, asciiDigit] of getLocalizedDigits(locale)) {
		normalized = normalized.replaceAll(localizedDigit, asciiDigit);
	}

	normalized = normalized
		.replaceAll(symbols.group, '')
		.replaceAll(symbols.decimal, '.')
		.replaceAll(symbols.minusSign, '-')
		.replaceAll(symbols.plusSign, '+')
		.replaceAll(symbols.percentSign, '%')
		.replace(/[^0-9.+\-%]/g, '')
		.replace(/%/g, '');

	if (isAccountingNegative && !normalized.startsWith('-')) {
		normalized = `-${normalized}`;
	}

	return normalized;
}

export function roundNumberValueToFormat(
	value: number,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): number {
	if (!Number.isFinite(value)) return value;
	const maximumFractionDigits = getFormatterMaximumFractionDigits(locale, formatOptions);
	return roundToPrecision(value, maximumFractionDigits);
}

export function resolveNumberFieldLocale(locale: string | undefined): string | undefined {
	return locale ?? getRuntimeLocale();
}

export function formatNumberValue(
	value: number | null,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): string {
	if (value === null || !Number.isFinite(value)) return '';
	if (formatOptions?.style === 'percent') {
		return formatLiteralPercentValue(value, locale, formatOptions);
	}
	return createFormatter(locale, formatOptions).format(value);
}

export function parseNumberInput(
	input: string,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): NumberParseResult {
	const trimmed = input.trim();
	if (!trimmed) return { kind: 'empty', value: null };

	if (hasUnsupportedAlphabeticCharacters(trimmed, locale, formatOptions)) {
		return { kind: 'invalid', value: null };
	}

	const normalized = normalizeLocalizedNumber(trimmed, locale);
	let numericText = normalized.replace(/%$/, '');

	if (numericText === '') return { kind: 'invalid', value: null };

	if (/^[+-]$/.test(numericText) || /^[+-]?\.$/.test(numericText)) {
		return { kind: 'partial', value: null };
	}

	if (/^[+-]?\d+\.$/.test(numericText)) {
		return {
			kind: 'partial',
			value: roundNumberValueToFormat(Number(numericText), locale, formatOptions)
		};
	}

	// With percent style and no fraction digits allowed, sub-1 decimals like
	// "0.5" are read as the fractional percent form and become "5" (%). This
	// must not apply to inputs with an integer part ("12.5"): those fall
	// through and get rounded to the formatter's fraction digits instead of
	// being digit-concatenated into "125".
	if (
		formatOptions?.style === 'percent' &&
		!acceptsPercentFractions(locale, formatOptions) &&
		/^[+-]?0?\.\d+$/.test(numericText)
	) {
		numericText = numericText.replace('.', '');
	}

	if (!/^[+-]?(?:\d+|\d+\.\d+|\.\d+)$/.test(numericText)) {
		return { kind: 'invalid', value: null };
	}

	const value = Number(numericText);
	if (!Number.isFinite(value)) return { kind: 'invalid', value: null };

	return {
		kind: 'valid',
		value: roundNumberValueToFormat(value, locale, formatOptions)
	};
}

export function normalizeStep(step: NumberFieldStep | undefined): number {
	if (step === 'any') return 1;
	return Number.isFinite(step) && Number(step) > 0 ? Number(step) : 1;
}

export function clampNumber(
	value: number,
	min: number | undefined,
	max: number | undefined
): number {
	let nextValue = value;
	if (Number.isFinite(min) && min !== undefined) {
		nextValue = Math.max(min, nextValue);
	}
	if (Number.isFinite(max) && max !== undefined) {
		nextValue = Math.min(max, nextValue);
	}
	return nextValue;
}

export function snapNumberToStep(
	value: number,
	step: NumberFieldStep | undefined,
	min: number | undefined
): number {
	if (step === 'any') return value;

	const resolvedStep = normalizeStep(step);
	const base = Number.isFinite(min) && min !== undefined ? min : 0;
	const precision = Math.max(
		decimalPlaces(value),
		decimalPlaces(resolvedStep),
		decimalPlaces(base)
	);
	const snapped = base + Math.round((value - base) / resolvedStep) * resolvedStep;
	return roundToPrecision(snapped, precision);
}

export function getStepBaseValue(
	value: number | null,
	min: number | undefined,
	max: number | undefined
): number {
	if (value !== null && Number.isFinite(value)) return value;
	if (Number.isFinite(min) && min !== undefined) return min;
	if (Number.isFinite(max) && max !== undefined && max < 0) return max;
	return 0;
}

export function stepNumberValue(
	value: number | null,
	direction: -1 | 1,
	options: {
		min: number | undefined;
		max: number | undefined;
		step: NumberFieldStep | undefined;
		multiplier?: number;
		snapOnStep?: boolean;
	}
): number {
	const baseStep = normalizeStep(options.step);
	const resolvedStep = baseStep * (options.multiplier ?? 1);
	const baseValue = getStepBaseValue(value, options.min, options.max);
	const precision = Math.max(
		decimalPlaces(baseValue),
		decimalPlaces(resolvedStep),
		decimalPlaces(options.min ?? 0)
	);
	const nextValue = roundToPrecision(baseValue + resolvedStep * direction, precision);
	const snapStep: NumberFieldStep | undefined =
		options.step !== 'any' && resolvedStep < baseStep ? resolvedStep : options.step;
	const steppedValue = options.snapOnStep
		? snapNumberToStep(nextValue, snapStep, options.min)
		: nextValue;

	return clampNumber(steppedValue, options.min, options.max);
}

export function isValueOutOfRange(
	value: number | null,
	min: number | undefined,
	max: number | undefined
): boolean {
	if (value === null) return false;
	if (Number.isFinite(min) && min !== undefined && value < min) return true;
	if (Number.isFinite(max) && max !== undefined && value > max) return true;
	return false;
}
