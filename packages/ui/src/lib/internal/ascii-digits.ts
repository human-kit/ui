/**
 * The text with the decimal digits of each script as ASCII digits: `٤２` is `42`. A phone in
 * Arabic has these digits on its keyboard, and a Japanese keyboard types the full-width ones.
 */
export function toAsciiDigits(text: string): string {
	return text.replace(/\p{Nd}/gu, (digit) => {
		// Unicode puts the ten digits of a script together, in order, and starts with the zero.
		let before = 0;
		while (/\p{Nd}/u.test(String.fromCodePoint(digit.codePointAt(0)! - before - 1))) before += 1;
		return `${before % 10}`;
	});
}
