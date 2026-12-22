import editor from './editor.mjs';

/** Finds how to touch the keys, and saves the elements of the keyboards and menus. */
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) }] });
export default {
	...editor,
	variants: [{ name: 'new', url: '/new/index.html' }],
	scenarios: [
		{ name: 'keys', value: doc(''), async run(d, snap) {
			const { s, need, read, dump } = d.lab;
			await d.focusEnd(); await dump('keyboard'); await snap('keyboard');
			await read();
			const ways = {
				type: () => d.type('abcdefgh'),
				'type fast': () => d.type('abcdefgh', 5),
				'one call each': async () => { for (const c of 'abcdefgh') await s.touches([[...(await need(c)), 40, 0]]); },
				'mobile: tap': async () => { for (const c of 'abcdefgh') { const [x, y] = await need(c); await s.run('mobile: tap', { x, y }); } }
			};
			for (const [name, run] of Object.entries(ways)) {
				const t = Date.now();
				try { await run(); } catch (e) { console.log(name, String(e).slice(0, 200)); }
				const ms = Date.now() - t;
				await d.wait(4000);
				await snap(name, ms);
				await d.press('space'); await d.wait(2000); await snap(`${name}, space`);
			}
		} },
		{ name: 'bar', value: doc(''), async run(d, snap) { await d.focusEnd(); await d.type('tomor'); await d.wait(1500); await d.lab.dump('bar'); await snap('bar'); await d.suggestion('tomorrow'); await snap('suggestion'); } },
		{ name: 'menu', value: doc('make this strong now'), async run(d, snap) {
			await d.focusEnd(); await d.wait(800); await d.doubleTap(await d.point('strong', 3)); await d.wait(1500); await d.lab.dump('menu'); await snap('menu');
			await d.menu('Copy'); await snap('copy'); await d.paste('now', 3); await snap('paste');
		} },
		{ name: 'emoji', value: doc('hi'), async run(d, snap) { await d.focusEnd(); await d.touch(await d.lab.need('emoji', 'Emoji')); await d.wait(2500); await d.lab.dump('emoji'); await snap('panel'); } },
		{ name: 'accent', value: doc('hi'), async run(d, snap) { await d.focusEnd(); await d.accent('e', 'é'); await snap('accent'); } },
		{ name: 'keyboards', value: doc('hi'), async run(d, snap) {
			await d.focusEnd();
			for (const n of [1, 2, 3, 2, 1, 3]) {
				const { keys } = await d.lab.read();
				const globe = keys['Next keyboard'] ?? keys.Emoji;
				console.log('globe', n, !!globe, Object.keys(keys).slice(27, 50).join(' '));
				if (!globe) break;
				await d.lab.s.touches(Array.from({ length: n }, () => [...globe, 50, 120])); await d.wait(2500); await snap(`${n} taps`);
			}
		} }
	]
};
