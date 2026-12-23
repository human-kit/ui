/**
 * MessageList: a scroll up through the loads of older messages, on real browsers. The demo of this
 * branch has a last load, and `window.__loadMs` is the time of a load.
 */
const j = JSON.stringify;
const INSTALL = `(() => {
	if (window.$rec) return true;
	const feed = (window.$feed = document.querySelectorAll('[data-message-list-viewport]')[1]);
	window.__device = { commands: { rect({ selector, scroll }) {
		const el = selector === 'feed' ? feed : document.querySelector(selector);
		if (!el) return null;
		if (scroll) el.scrollIntoView({ block: 'center', behavior: 'instant' });
		const { left, top, width, height } = el.getBoundingClientRect();
		return [left, top, width, height].map((n) => Math.round(n * 10) / 10);
	} } };
	const pages = [];
	for (let e = feed.parentElement; e; e = e.parentElement) pages.push(e);
	window.$pageY = () => Math.round(scrollY + pages.reduce((sum, e) => sum + (e === document.scrollingElement ? 0 : e.scrollTop), 0));
	const set = () => +(feed.querySelector('article')?.getAttribute('aria-setsize') ?? 0);
	window.$state = () => ({ top: Math.round(feed.scrollTop), toStart: Math.round(feed.scrollHeight - feed.clientHeight + feed.scrollTop), set: set(), rows: feed.querySelectorAll('article').length, pageY: $pageY(), feedTop: Math.round(feed.getBoundingClientRect().top), contain: getComputedStyle(feed).overscrollBehaviorY });
	// The writes of the list, to tell its corrections from the scroll of the browser.
	const native = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
	let corrected = 0, writes = 0;
	Object.defineProperty(feed, 'scrollTop', { configurable: true, get() { return native.get.call(feed); }, set(v) { writes++; const from = native.get.call(feed); native.set.call(feed, v); corrected += native.get.call(feed) - from; } });
	let rec = null, prev = null, touching = false, lift = 0, wheels = 0;
	addEventListener('touchstart', () => { touching = true; }, { capture: true, passive: true });
	for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { touching = false; lift = performance.now(); }, { capture: true, passive: true });
	feed.addEventListener('wheel', () => wheels++, { passive: true });
	const sample = () => {
		const view = feed.getBoundingClientRect(), now = performance.now(), fix = corrected;
		corrected = 0;
		const cur = { t: now, top: feed.scrollTop, set: set(), rows: new Map(), view: view.top };
		for (const a of feed.querySelectorAll('article')) { const r = a.getBoundingClientRect(); if (r.bottom > view.top && r.top < view.bottom) cur.rows.set(a, r.top - view.top); }
		if (rec && prev) {
			rec.frames++;
			let off = Infinity;
			for (const [a, top] of cur.rows) if (prev.rows.has(a)) off = Math.min(off, Math.abs(top - prev.rows.get(a) + cur.top - prev.top - fix));
			// The rubber band moves the content with no scroll: only a frame inside the range counts.
			if (!cur.rows.size) rec.blank++;
			else if (off !== Infinity && off > 1.5) rec.jumps.push([Math.round(off * 10) / 10, cur.set !== prev.set ? 'load' : 'frame', Math.round(cur.top)]);
			if (Math.abs(cur.view - prev.view) > 1) rec.feedMoves++;
			if (cur.set !== prev.set) rec.loads.push({ set: cur.set, i: rec.series.length, touching, afterLift: lift && !touching ? Math.round(now - lift) : null, toStart: Math.round(feed.scrollHeight - feed.clientHeight + cur.top) });
			rec.series.push([Math.round(now), Math.round(cur.top * 10) / 10]);
		}
		prev = cur;
	};
	// An observer of a size that changes in each frame runs after the one of the list, before the paint.
	const probe = document.createElement('div');
	probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
	document.body.append(probe);
	let wide = 0;
	new ResizeObserver(() => { sample(); requestAnimationFrame(() => { probe.style.width = 1 + (wide ^= 1) + 'px'; }); }).observe(probe);
	window.$rec = () => { rec = { frames: 0, blank: 0, feedMoves: 0, jumps: [], loads: [], series: [], writes, wheels, pageY: $pageY() }; lift = 0; return true; };
	window.$end = () => {
		const r = rec; rec = null;
		const speed = (from, to) => { const a = r.series[Math.max(0, from)], b = r.series[Math.min(r.series.length - 1, to)]; return a && b && b[0] > a[0] ? Math.round(((b[1] - a[1]) / (b[0] - a[0])) * 1000) : 0; };
		const last = r.series[r.series.length - 1]?.[1] ?? 0;
		return {
			loads: r.loads.map((l) => ({ set: l.set, touching: l.touching, msAfterLift: l.afterLift, toStart: l.toStart, speedBefore: speed(l.i - 6, l.i - 1), speedAfter: speed(l.i + 1, l.i + 7), travelAfter: Math.round(last - (r.series[l.i]?.[1] ?? last)) })),
			jumps: r.jumps.slice(0, 6), jumpCount: r.jumps.length, blank: r.blank, frames: r.frames, feedMoves: r.feedMoves, writes: writes - r.writes, wheels: wheels - r.wheels, page: [r.pageY, $pageY()]
		};
	};
	// The control: the page without the fix.
	window.$free = (on) => { document.getElementById('free')?.remove(); if (on) { const s = document.createElement('style'); s.id = 'free'; s.textContent = '[data-message-list-viewport]{overscroll-behavior:auto!important}'; document.head.append(s); } return true; };
	return true;
})()`;

const step = async (snap, label, fn) => {
	let value;
	try { value = await fn(); } catch (e) { value = { error: String(e).slice(0, 200) }; }
	await snap(label, value);
	return value;
};
/** A gesture of the system toward older messages (`up`) or newer ones. */
const GESTURES = {
	async finger(d, up) { const from = await d.place('feed', [0.5, up ? 0.12 : 0.88]); await d.move(d.screen(from), d.screen([from[0], from[1] + (up ? 290 : -290)]), { ms: 90, hold: 0 }); },
	async slowFinger(d, up) { const from = await d.place('feed', [0.5, up ? 0.12 : 0.88]); await d.move(d.screen(from), d.screen([from[0], from[1] + (up ? 290 : -290)]), { ms: 1500, hold: 0 }); },
	async wheel(d, up) { await d.wheel(d.screen(await d.place('feed')), up ? 6 : -6, 6, 60); },
	async trackpad(d, up) { await d.trackpad(d.screen(await d.place('feed')), up ? 45 : -45); }
};
const kinds = (d) => (d.platform === 'macos' ? ['wheel', 'trackpad'] : ['finger']);
const ready = async (d, ms) => { await d.eval(`(window.__loadMs = ${ms}, $free(false))`); await d.rect('feed', { scroll: true }); await d.wait(500); };
/** Goes to a place before the start with a script, thus the next gesture gets to it. */
const near = async (d, px) => { await d.eval(`$feed.scrollTop = ${px} - ($feed.scrollHeight - $feed.clientHeight)`); await d.wait(300); await d.eval(`$feed.scrollTop = ${px} - ($feed.scrollHeight - $feed.clientHeight)`); await d.wait(500); return d.eval('$state()'); };

/** Gestures up until there are no more messages. */
async function climb(d, kind, limit) {
	const trace = [];
	await d.eval('$rec()');
	let before = await d.eval('$state()');
	let still = 0, worst = 0;
	for (let i = 0; i < limit; i++) {
		await GESTURES[kind](d, true);
		await d.wait(700);
		const now = await d.eval('$state()');
		trace.push([now.top, now.set, now.pageY]);
		still = now.top === before.top && now.set === before.set ? still + 1 : 0;
		worst = Math.max(worst, still);
		before = now;
		if (now.set >= 300 && now.toStart < 2) break;
	}
	return { gestures: trace.length, mostGesturesWithNoMove: worst, ...(await d.eval('$end()')), state: before, trace };
}

const climbing = (kind) => ({ name: `loads: ${kind}`, fresh: true, only: kind === 'finger' ? ['ios', 'android'] : ['macos'], async run(d, snap) {
	await ready(d, 600);
	await step(snap, 'start', () => d.eval('$state()'));
	await step(snap, 'up through all the loads', () => climb(d, kind, 90));
	await step(snap, 'up again at the true start: the page scrolls', async () => { for (let i = 0; i < 12 && ((await d.eval('$state()')).set < 300 || (await d.eval('$state()')).toStart > 1); i++) { await near(d, 0); await d.wait(900); } await d.rect('feed', { scroll: true }); await d.wait(1200); const before = await d.eval('$state()'); await GESTURES[kind](d, true); await d.wait(1500); return { before, after: await d.eval('$state()') }; });
	await step(snap, 'down at the end: the page scrolls', async () => { await d.rect('feed', { scroll: true }); await d.eval('$feed.scrollTop = 0'); await d.wait(1200); const before = await d.eval('$state()'); await GESTURES[kind](d, false); await d.wait(1500); return { before, after: await d.eval('$state()') }; });
} });
/** Gestures at the start while a load runs. `valid` tells that the load did not end before the last one. */
const during = async (d, kind) => {
	await near(d, 200);
	await d.eval('$rec()');
	const from = await d.eval('$state()');
	const places = [];
	for (let i = 0; i < 4; i++) { await GESTURES[kind](d, true); await d.wait(900); const s = await d.eval('$state()'); places.push([s.top, s.pageY, s.set]); }
	const state = await d.eval('$state()');
	return { valid: state.set === from.set, places, ...(await d.eval('$end()')), state };
};
const control = (kind) => ({ name: `control, no containment: ${kind}`, fresh: true, only: kind === 'finger' ? ['ios', 'android'] : ['macos'], async run(d, snap) {
	await ready(d, 60000);
	await d.eval('$free(true)');
	await step(snap, 'up 4 times while a load runs', () => during(d, kind));
} });
const contained = (kind) => ({ name: `the same, with the fix: ${kind}`, fresh: true, only: kind === 'finger' ? ['ios', 'android'] : ['macos'], async run(d, snap) {
	await ready(d, 60000);
	await step(snap, 'up 4 times while a load runs', () => during(d, kind));
	await step(snap, 'up after the load', async () => {
		const set = (await d.eval('$state()')).set;
		for (let i = 0; i < 90 && (await d.eval('$state()')).set === set; i++) await d.wait(1000);
		await d.eval('window.__loadMs = 600');
		const before = await d.eval('$state()'); await GESTURES[kind](d, true); await d.wait(900); return { before, after: await d.eval('$state()') };
	});
} });
/** A load that ends while the fling still moves. */
const flings = (kind) => ({ name: `fling over a load: ${kind}`, fresh: true, only: kind === 'finger' ? ['ios', 'android'] : ['macos'], async run(d, snap) {
	await d.eval('window.__maxLoads = 30');
	for (const [ms, px] of [[60, 1100], [150, 1100], [300, 1100], [150, 700], [600, 700]]) {
		await ready(d, ms);
		await near(d, px);
		await step(snap, `load of ${ms} ms, from ${px} px`, async () => { await d.eval('$rec()'); await GESTURES[kind](d, true); await d.wait(3200); return { ...(await d.eval('$end()')), state: await d.eval('$state()') }; });
	}
} });

export default {
	variants: [{ name: 'docs', url: '/docs/message-list' }],
	// The docs are static pages: wait until the components are alive.
	async open(d) {
		await d.wait(3500);
		await d.eval(INSTALL);
	},
	brief: (s) => j(s.extra ?? null),
	scenarios: [
		// The first minute of a simulator is slow.
		{ name: 'warm up', fresh: true, async run(d, snap) { await d.wait(15000); await step(snap, 'start', () => d.eval('$state()')); } },
		...['wheel', 'trackpad', 'finger'].flatMap((kind) => [climbing(kind), contained(kind), control(kind)]),
		flings('trackpad'), flings('finger'),
		{ name: 'slow finger at the start while a load ends', fresh: true, only: ['ios', 'android'], async run(d, snap) {
			for (const ms of [2200, 3000, 3800]) {
				await step(snap, `load of ${ms} ms`, async () => { await ready(d, ms); await near(d, 350); await d.eval('$rec()'); await GESTURES.slowFinger(d, true); await d.wait(2500); return { ...(await d.eval('$end()')), state: await d.eval('$state()') }; });
			}
		} }
	]
};
