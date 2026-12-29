/**
 * The widths of the characters of a text of 12 px in Arial, in groups: a server cannot measure a
 * text. A font of another design gives other widths, thus the result is a guess.
 */
const WIDTHS: [number, string][] = [
	[2.7, 'ijl’\''],
	[3.3, ' .,:;!|/\\Ift'],
	[4.1, '()[]-r'],
	[6, 'cksvxyzJ'],
	[7.4, 'FTZ'],
	[8.3, 'ABEKPSVXYCDHNRU&'],
	[9.3, 'GOQw'],
	[10.2, 'mM%'],
	[11.6, 'W@']
];
const byCharacter = new Map(
	WIDTHS.flatMap(([width, characters]) => [...characters].map((c) => [c, width] as const))
);

/** The width of the longest line of a label, in pixels. */
export function textWidth(text: string): number {
	return Math.max(
		...text
			.split('\n')
			.map((line) => [...line].reduce((sum, c) => sum + (byCharacter.get(c) ?? 6.7), 0))
	);
}
