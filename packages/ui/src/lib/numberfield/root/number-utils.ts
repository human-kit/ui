import { toAsciiDigits } from '../../internal/ascii-digits.js';
import { getNumberFormat, resolveLocale } from '../../internal/intl-cache.js';
import { decimalPlaces, roundToPrecision } from '../../internal/number-precision.js';
export type NumberFieldStep = number | 'any';

export type NumberParseResult =
	| { kind: 'empty'; value: null }
	| { kind: 'partial'; value: number | null }
	| { kind: 'invalid'; value: null }
	| { kind: 'valid'; value: number };

const numericPartPattern = /^(integer|group|decimal|fraction|minusSign|plusSign)$/;

// Frozen, so that the cache of formatters finds them without serializing them.
const PARTS_OPTIONS: Intl.NumberFormatOptions = Object.freeze({
	useGrouping: true,
	signDisplay: 'always'
});
const PERCENT_OPTIONS: Intl.NumberFormatOptions = Object.freeze({ style: 'percent' });
const DIGIT_OPTIONS: Intl.NumberFormatOptions = Object.freeze({ useGrouping: false });

// What a separator or a sign of a format means to `Number()`.
const ASCII_SYMBOLS: Partial<Record<Intl.NumberFormatPartTypes, string>> = {
	group: '',
	decimal: '.',
	minusSign: '-',
	plusSign: '+'
};
// One number for each plural form of the languages, and for each form that a big number gets.
const PLURAL_SAMPLES = [0, 1, 2, 3, 5, 11, 100, 1.5, 12345.6, 1e6];

const INVALID: NumberParseResult = { kind: 'invalid', value: null };

/** A finite number: `undefined`, `NaN` and the infinities are not. */
const isFiniteNumber = (value: unknown): value is number => Number.isFinite(value);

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

/** The text without its spaces and its direction marks: a person does not type the same ones. */
const squeeze = (text: string) =>
	text.replace(/[\s\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');

const hasLetter = (text: string) => /\p{L}/u.test(text);

/** The ASCII digit or symbol of each character that a number of the field can have. */
function getAsciiCharacters(
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): Record<string, string> {
	// The minus signs of typography and the full-width symbols come from a paste or from a
	// Japanese keyboard. A sign that is only removed makes a different number.
	const ascii: Record<string, string> = {
		'\u2212': '-',
		'\u2013': '-',
		'\uff0d': '-',
		'\uff0b': '+',
		'\uff0e': '.'
	};
	// The format of the field comes last: a locale can have other separators for a price.
	for (const options of [PARTS_OPTIONS, formatOptions]) {
		const formatter = createFormatter(locale, options);
		for (const { type, value } of [
			...formatter.formatToParts(1),
			...formatter.formatToParts(-12345.6)
		]) {
			const symbol = ASCII_SYMBOLS[type];
			if (symbol !== undefined) ascii[squeeze(value)] = symbol;
		}
	}
	// The digits of a few numbering systems are letters (`hanidec`): `toAsciiDigits` keeps those.
	const digits = getNumberFormat(locale, DIGIT_OPTIONS).format(1234567890);
	[...digits].forEach((digit, index) => (ascii[digit] = `${(index + 1) % 10}`));
	return ascii;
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

/** The number of the text in ASCII. A letter that the format does not have stays in it. */
function normalizeLocalizedNumber(
	input: string,
	locale: string | undefined,
	formatOptions: Intl.NumberFormatOptions | undefined
): string {
	let text = toAsciiDigits(squeeze(input));
	const isAccountingNegative = text.includes('(') && text.includes(')');

	if (hasLetter(text)) {
		// The words of the format (a currency, a unit), the long ones first: one can hold another.
		// The `K` of a compact number is not one of them: without it, the number is a different one.
		const formatter = createFormatter(locale, formatOptions);
		const words = PLURAL_SAMPLES.flatMap((sample) => formatter.formatToParts(sample))
			.filter(({ type, value }) => /^(currency|unit|literal)$/.test(type) && hasLetter(value))
			.map(({ value }) => squeeze(value))
			.sort((a, b) => b.length - a.length);
		for (const word of words) text = text.replaceAll(word, '');
	}

	const ascii = getAsciiCharacters(locale, formatOptions);
	text = text.replace(/[^]/gu, (character) => ascii[character] ?? character);
	text = text.replace(/[^\d.+\-\p{L}]/gu, '');

	return isAccountingNegative && !text.startsWith('-') ? `-${text}` : text;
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
	return locale === undefined ? getRuntimeLocale() : resolveLocale(locale);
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

	let numericText = normalizeLocalizedNumber(trimmed, locale, formatOptions);

	if (numericText === '') return INVALID;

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
		return INVALID;
	}

	const value = Number(numericText);
	if (!Number.isFinite(value)) return INVALID;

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
	if (isFiniteNumber(min)) {
		nextValue = Math.max(min, nextValue);
	}
	if (isFiniteNumber(max)) {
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
	const base = isFiniteNumber(min) ? min : 0;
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
	if (isFiniteNumber(min)) return min;
	if (isFiniteNumber(max) && max < 0) return max;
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
	if (isFiniteNumber(min) && value < min) return true;
	if (isFiniteNumber(max) && value > max) return true;
	return false;
}
