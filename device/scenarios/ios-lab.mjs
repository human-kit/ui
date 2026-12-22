import editor from './editor.mjs';

/** Finds how to touch the keys fast, and saves the elements of the keyboards and menus. */
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) }] });
export default {
	...editor,
	variants: [{ name: 'new', url: '/new/index.html' }],
	scenarios: [
		{ name: 'keys', value: doc(''), async run(d, snap) {
			const { fingers, move, down, up, pause, need, read, dump } = d.lab;
			await d.focusEnd(); await d.wait(1000); await dump('keyboard'); await snap('keyboard');
			await read();
			const keys = []; for (const c of 'abcde') keys.push(await need(c));
			const ways = {
				'pauses 35 30': () => fingers(keys.flatMap((k) => [move(k), down, pause(35), up, pause(30)])),
				'pauses 60 120': () => fingers(keys.flatMap((k) => [move(k), down, pause(60), up, pause(120)])),
				'slow move': () => fingers(keys.flatMap((k) => [move(k, 40), down, pause(40), up])),
				'no pause after': () => fingers(keys.flatMap((k) => [move(k), down, pause(40), up])),
				'two fingers': () => fingers(keys.flatMap((k, i) => (i % 2 ? [pause(0), pause(0), pause(80), pause(0)] : [move(k), down, pause(80), up])), keys.flatMap((k, i) => (i % 2 ? [move(k), down, pause(80), up] : [pause(0), pause(0), pause(80), pause(0)]))),
				'five fingers': () => fingers(...keys.map((k, i) => [pause(i * 70), move(k), down, pause(40), up])),
				'one call each': async () => { for (const k of keys) await fingers([move(k), down, pause(30), up]); }
			};
			for (const [name, run] of Object.entries(ways)) {
				const t = Date.now();
				try { await run(); } catch (e) { console.log(name, String(e).slice(0, 200)); }
				const ms = Date.now() - t;
				await snap(name, ms);
				await d.press('space');
				await d.host.command('mount', { name, value: doc('') }); await d.wait(500); await d.focusEnd();
			}
		} },
		{ name: 'bar', value: doc(''), async run(d, snap) {
			const { fingers, move, down, up, pause, need, dump } = d.lab;
			await d.focusEnd(); for (const c of 'tomor') await fingers([move(await need(c)), down, pause(30), up]);
			await d.wait(1200); await dump('bar'); await snap('bar');
		} },
		{ name: 'menu', value: doc('make this strong now'), async run(d, snap) {
			await d.focusEnd(); await d.wait(800); await d.doubleTap(await d.point('strong', 3)); await d.wait(1200); await d.lab.dump('menu'); await snap('menu');
		} },
		{ name: 'keyboards', value: doc('hi'), async run(d, snap) {
			await d.focusEnd(); await d.wait(800);
			await d.touch(await d.lab.need('more', 'numbers')); await d.wait(800); await d.lab.dump('symbols'); await snap('symbols');
			await d.touch(await d.lab.need('more', 'letters')); await d.wait(800);
			for (let i = 0; i < 5; i++) {
				const { keys } = await d.lab.read();
				const globe = keys['Next keyboard'] ?? keys.Emoji;
				console.log('globe', i, !!globe, Object.keys(keys).slice(0, 60).join(' '));
				if (!globe) break;
				await d.touch(globe); await d.wait(1800); await d.lab.dump(`globe-${i}`); await snap(`globe ${i}`);
			}
		} }
	]
};
