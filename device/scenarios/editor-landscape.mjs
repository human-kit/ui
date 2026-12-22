import editor from './editor.mjs';

/** iOS: finds the coordinates that a touch needs in landscape, then types there. */
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'one two three' }] }] };
export default {
	...editor,
	scenarios: [
		{ name: 'keys in landscape', value: doc, async run(d, snap) {
			await d.caret('two', 3); await d.type('x'); await snap('portrait: x');
			await d.rotate('LANDSCAPE'); await d.lab.dump('landscape');
			const orientation = await d.lab.s.call('GET', '/orientation'), rect = await d.lab.s.call('GET', '/window/rect');
			console.log(orientation, JSON.stringify(rect));
			const short = Math.min(rect.width, rect.height), long = Math.max(rect.width, rect.height);
			const maps = { a: ([x, y]) => [y, short - x], b: ([x, y]) => [long - y, x], c: ([x, y]) => [short - x, long - y] };
			for (const [key, name] of [['a', 'a'], ['b', 'b'], ['c', 'c']]) {
				const at = await d.lab.need(key), to = maps[name](at);
				await d.lab.s.touches([to]).catch((e) => console.log(String(e).slice(0, 200)));
				await d.wait(1500);
				await snap(`map ${name}: ${at.map(Math.round)} to ${to.map(Math.round)}`);
			}
			await d.rotate('PORTRAIT'); await snap('portrait again'); await d.type('z'); await snap('portrait: z');
		} }
	]
};
