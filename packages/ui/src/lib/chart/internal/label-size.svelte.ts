/**
 * The size of the text of the labels of a mark. It measures one label, the longest one, thus many
 * labels do not make many layout reads. The width of the others comes from their length.
 */
export function createLabelSize(group: () => SVGGElement | null, texts: () => readonly string[]) {
	// The usual size of a small sans-serif text, until the first measure and on a server.
	let character = $state(7);
	let height = $state(16);
	$effect(() => {
		let longest = 0;
		const all = texts();
		all.forEach((text, i) => {
			if (text.length > all[longest].length) longest = i;
		});
		const element = group()?.querySelectorAll('text')[longest];
		const length = all[longest]?.length;
		if (!element || !length) return;
		const box = element.getBBox();
		if (!box.width) return;
		[character, height] = [box.width / length, box.height];
	});
	return {
		/** Whether a text has room in a space. Some letters are wide, thus the width has a reserve. */
		fits: (text: string, width: number, space: number) =>
			text.length * character * 1.15 <= width && height <= space
	};
}
