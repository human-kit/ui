import base from './editor-double-tap.mjs';

/** The double taps with the new editor first, and with a short pause between the two touches. */
const doc = base.scenarios[0].value;
const selection = `(() => { const s = getSelection(); return s.anchorOffset + '-' + s.focusOffset + ' ' + String(s); })()`;
export default {
	...base,
	variants: ['new', 'old', 'old', 'new', 'new', 'old'].map((name) => ({ name, url: `/${name}/index.html` })),
	scenarios: Array.from({ length: 8 }, (_, i) => i + 1).flatMap((n) => [90, 40].map((pause) => ({
		name: `editor${pause} ${n}`, value: doc, async run(d, snap) {
			await d.focusEnd(); await d.wait(1000);
			const [x, y] = d.screen(await d.point('strong', 3));
			await d.lab.s.touches([[x, y, 45, pause], [x, y, 45, 0]]);
			await d.wait(1500); await snap('selected', await d.eval(selection));
		}
	})))
};
