import { untrack } from 'svelte';

/**
 * The width of each label of a mark, for a few labels, as the names around a circle. It measures again
 * when `texts` changes, thus `texts` must not read a value that comes from the widths.
 */
export function createLabelWidths(
	group: () => SVGGElement | null,
	texts: () => readonly unknown[]
) {
	let widths = $state.raw<number[]>([]);
	// A web font that loads after the first measure changes the widths.
	let fonts = $state(0);
	$effect(() => {
		const set = document.fonts;
		if (!set) return;
		const remeasure = () => fonts++;
		set.addEventListener('loadingdone', remeasure);
		void set.ready.then(remeasure);
		return () => set.removeEventListener('loadingdone', remeasure);
	});
	$effect(() => {
		void [texts(), fonts];
		const next = Array.from(
			group()?.querySelectorAll('text') ?? [],
			(text) => text.getBBox().width
		);
		// The same widths are not a change: a layout that reads them would run again with no end.
		if (untrack(() => widths.join()) !== next.join()) widths = next;
	});
	return () => widths;
}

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
		// The label on the page can be a cut one.
		const length = element?.textContent?.length;
		if (!element || !length) return;
		const box = element.getBBox();
		if (!box.width) return;
		[character, height] = [box.width / length, box.height];
	});
	/** The width of a text. Some letters are wide, thus the width has a reserve. */
	const width = (text: string) => text.length * character * 1.15;
	return {
		width,
		/** Whether a text has room in a space. */
		fits: (text: string, space: number, across: number) => width(text) <= space && height <= across,
		/** A text for a space: the text, its start with an ellipsis, or nothing for a small space. */
		cut(text: string, space: number, across: number) {
			if (height > across) return '';
			if (width(text) <= space) return text;
			const count = Math.floor(space / width(' ')) - 1;
			return count < 3 ? '' : [...text].slice(0, count).join('').trimEnd() + '…';
		}
	};
}
