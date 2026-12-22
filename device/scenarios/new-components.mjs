/**
 * Touch behaviour of the new components with the system touch of a real phone: carousel, scheduler,
 * gantt, scroll area, message list and the tooltip of the charts. Each step does something with a
 * finger and gives back what the page says; the screenshot shows what the eye sees.
 */
const j = JSON.stringify;

// Helpers that the page gets. A selector that starts with `js:` is an expression that gives the element.
const INSTALL = `(() => {
	window.__device = { commands: { rect({ selector, scroll }) {
		const el = selector.startsWith('js:') ? (0, eval)(selector.slice(3)) : [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length);
		if (!el) return null;
		if (scroll) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
		const { left, top, width, height } = el.getBoundingClientRect();
		return [left, top, width, height].map((n) => Math.round(n * 10) / 10);
	} } };
	const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
	window.$box = box;
	// The docs scroll in a box of their own, not in the window.
	window.$scroller = () => [...document.querySelectorAll('main *')].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300 && e.scrollHeight > e.clientHeight + 50) ?? document.scrollingElement;
	window.$pageY = () => Math.round($scroller().scrollTop);
	window.$carousel = (name) => {
		const roots = [...document.querySelectorAll('[data-carousel-root]')];
		if (name === 'hero') return roots[0];
		const heading = document.getElementById(name);
		return roots.find((r) => heading.compareDocumentPosition(r) & 4);
	};
	window.$carouselState = (name) => {
		const root = $carousel(name);
		const viewport = root.querySelector('[data-carousel-viewport]');
		const current = [...root.querySelectorAll('[data-carousel-item]')].find((e) => e.hasAttribute('data-current'));
		return { idx: current ? +current.dataset.index : null, left: Math.round(viewport.scrollLeft), top: Math.round(viewport.scrollTop), dragging: viewport.hasAttribute('data-dragging'), y: $pageY(), zoom: +visualViewport.scale.toFixed(3) };
	};
	window.$root = (i) => [...document.querySelectorAll('[data-scheduler-root]')][i];
	window.$grid = (i) => $root(i).querySelector('[data-scheduler-time-grid]');
	window.$ev = (i, title) => [...$root(i).querySelectorAll('[data-scheduler-event]:not([data-preview])')].find((e) => e.textContent.includes(title) && e.getClientRects().length);
	window.$btn = (i, text) => [...$root(i).querySelectorAll('button')].find((b) => b.textContent.trim() === text);
	window.$center = (el) => {
		const grid = el.closest('[data-scheduler-time-grid]');
		const g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
		grid.scrollTop += r.top - g.top - g.height / 2 + r.height / 2;
		grid.scrollLeft += r.left - g.left - g.width / 2 + r.width / 2;
	};
	window.$schedulerState = (i, title) => {
		const el = title && $ev(i, title);
		const grid = $grid(i);
		return {
			text: el ? el.innerText.replace(/\\s+/g, ' ') : null,
			box: box(el),
			active: el ? el.hasAttribute('data-handles-active') : null,
			activeCount: $root(i).querySelectorAll('[data-handles-active]').length,
			activeTitle: $root(i).querySelector('[data-handles-active]')?.innerText.replace(/\\s+/g, ' ').slice(0, 24) ?? null,
			dragging: $root(i).hasAttribute('data-dragging'),
			gridTop: grid ? Math.round(grid.scrollTop) : null,
			gridLeft: grid ? Math.round(grid.scrollLeft) : null,
			events: $root(i).querySelectorAll('[data-scheduler-event]:not([data-preview])').length,
			selection: $root(i).querySelectorAll('[data-scheduler-selection]').length,
			y: $pageY(),
			zoom: +visualViewport.scale.toFixed(3),
			sel: getSelection().toString().slice(0, 30)
		};
	};
	window.$bar = (title) => [...document.querySelectorAll('[data-gantt-bar]:not([data-preview])')].find((e) => e.textContent.includes(title) && e.getClientRects().length);
	window.$ganttState = (title) => {
		const el = title && $bar(title);
		const chart = document.querySelector('[data-gantt-chart]');
		return {
			box: box(el),
			active: el ? el.hasAttribute('data-handles-active') : null,
			activeCount: document.querySelectorAll('[data-gantt-bar][data-handles-active]').length,
			chartTop: Math.round(chart.scrollTop), chartLeft: Math.round(chart.scrollLeft),
			rows: document.querySelectorAll('[data-gantt-row]').length,
			toggles: [...document.querySelectorAll('[data-gantt-toggle]')].slice(0, 3).map((t) => t.getAttributeNames().filter((n) => /aria|data-/.test(n) && n !== 'data-gantt-toggle').map((n) => n + '=' + t.getAttribute(n)).join(' ')),
			bars: document.querySelectorAll('[data-gantt-bar]:not([data-preview])').length,
			y: $pageY(), zoom: +visualViewport.scale.toFixed(3), sel: getSelection().toString().slice(0, 30)
		};
	};
	window.$page = () => ({ y: $pageY(), zoom: +visualViewport.scale.toFixed(3), sel: getSelection().toString().slice(0, 30) });
	window.$tip = () => {
		const t = document.querySelector('[data-tooltip]');
		if (!t) return { exists: false, y: $pageY(), zoom: +visualViewport.scale.toFixed(3) };
		const s = getComputedStyle(t);
		const r = t.getBoundingClientRect();
		return { exists: true, text: t.innerText.replace(/\\s+/g, ' ').slice(0, 70), opacity: s.opacity, vis: s.visibility, disp: s.display, left: Math.round(r.left), top: Math.round(r.top), y: $pageY(), zoom: +visualViewport.scale.toFixed(3), sel: getSelection().toString().slice(0, 30) };
	};
	// The scroll of an element during a touch and after it, to see the momentum.
	const T = window.__trk = { el: null, axis: 'y', lift: null, last: 0 };
	const pos = () => (T.el === document.scrollingElement ? (T.axis === 'y' ? scrollY : scrollX) : T.axis === 'y' ? T.el.scrollTop : T.el.scrollLeft);
	addEventListener('touchend', () => { if (T.el && !T.lift) T.lift = { t: performance.now(), pos: pos() }; }, true);
	addEventListener('scroll', () => { if (T.el) T.last = performance.now(); }, true);
	T.begin = (expr, axis) => { T.el = (0, eval)(expr); T.axis = axis; T.lift = null; T.last = 0; return Math.round(pos()); };
	T.result = () => {
		const end = Math.round(pos());
		const lift = T.lift ? Math.round(T.lift.pos) : null;
		return { atLift: lift, end, afterLift: lift === null ? null : end - lift, msAfterLift: T.lift && T.last > T.lift.t ? Math.round(T.last - T.lift.t) : 0, y: $pageY() };
	};
	return true;
})()`;

const step = async (snap, label, fn) => {
	let value;
	try { value = await fn(); } catch (e) { value = { error: String(e).slice(0, 200) }; }
	await snap(label, value);
};
const show = (d, place) => d.rect(place, { scroll: true });
/** A flick: a short, fast move. The scroll of `expr` is measured until it stops. */
async function fling(d, place, [dx, dy], { ms = 90, at, expr = '$scroller()', axis = 'y', settle = 1800 } = {}) {
	const start = await d.eval(`__trk.begin(${j(expr)}, ${j(axis)})`);
	const from = await d.place(place, at);
	await d.move(d.screen(from), d.screen([from[0] + dx, from[1] + dy]), { ms, hold: 0 });
	await d.wait(settle);
	return { start, ...(await d.eval('__trk.result()')) };
}
const rotated = async (d, orientation) => { await d.rotate(orientation); await d.wait(1200); };

const carousel = (name) => `$carouselState(${j(name)})`;
const heroViewport = 'js:$carousel("hero").querySelector("[data-carousel-viewport]")';
const sched = (i, title) => `$schedulerState(${i}, ${j(title ?? '')})`;
const ev = (i, title) => `js:$ev(${i}, ${j(title)})`;
const handle = (i, title, side) => `js:$ev(${i}, ${j(title)}).querySelector('[data-scheduler-resize="${side}"]')`;
const bar = (title) => `js:$bar(${j(title)})`;
const centerBar = async (d, title) => { await d.eval(`(() => { const c = document.querySelector('[data-gantt-chart]'); const b = $bar(${j(title)}); const r = b.getBoundingClientRect(), g = c.getBoundingClientRect(); c.scrollLeft += r.left - g.left - g.width / 2 + r.width / 2; })()`); await d.wait(350); };

/** Tooltip steps for a chart: `mark` is the selector of the elements that a finger can tap. */
function tooltip(mark, count) {
	const point = (n) => `js:[...document.querySelectorAll(${j(mark)})].filter((e) => e.getClientRects().length)[${n}]`;
	return async (d, snap) => {
		await show(d, point(0)); await d.wait(300);
		await step(snap, 'before', () => d.eval('$tip()'));
		await step(snap, 'tap first', async () => { await d.tap(point(0)); return d.eval('$tip()'); });
		await step(snap, 'tap another', async () => { await d.tap(point(count)); return d.eval('$tip()'); });
		await step(snap, 'tap outside the chart', async () => { await d.tap([8, 8]); return d.eval('$tip()'); });
		await step(snap, 'tap again, then tap the plot background', async () => {
			await d.tap(point(1));
			const shown = await d.eval('$tip()');
			const [x, y, w, h] = await d.rect('main [data-chart]');
			await d.tap([x + 6, y + h - 4]);
			return { shown, after: await d.eval('$tip()') };
		});
		await step(snap, 'slide across the plot', async () => {
			await d.tap(point(0));
			await d.drag(point(0), [Math.round((await d.rect(point(count)))[0] - (await d.rect(point(0)))[0]), 0], { ms: 700 });
			return d.eval('$tip()');
		});
		await step(snap, 'vertical swipe from the plot', async () => {
			await show(d, point(1)); await d.wait(300);
			const before = await d.eval('$page()');
			await d.drag(point(1), [0, -200], { ms: 350 });
			return { before, after: await d.eval('$tip()') };
		});
		await step(snap, 'double tap two points', async () => {
			await show(d, point(0)); await d.wait(300);
			await d.doubleTap(point(0));
			const first = await d.eval('$tip()');
			await d.doubleTap(point(count));
			return { first, second: await d.eval('$tip()') };
		});
		await step(snap, 'long press', async () => {
			await d.longPress(point(1), 1000);
			return d.eval('$tip()');
		});
	};
}

const suite = {
	// The docs are static pages: wait until the components are alive.
	async open(d) { await d.wait(3500); await d.eval(INSTALL); },
	brief: (s) => `${JSON.stringify(s.extra ?? null)}${s.log?.length ? ` | ${s.log.filter((l) => /pointercancel|contextmenu/.test(l)).slice(0, 4).join(', ')}` : ''}`,
	scenarios: [
		// ---- 1. Carousel
		{ name: 'carousel hero: swipes', url: '/docs/carousel', fresh: true, async run(d, snap) {
			await show(d, heroViewport); await d.wait(400);
			await step(snap, 'start', () => d.eval(carousel('hero')));
			await step(snap, 'swipe left', async () => { await d.drag(heroViewport, [-200, 0], { ms: 250 }); await d.wait(600); return d.eval(carousel('hero')); });
			await step(snap, 'swipe left again', async () => { await d.drag(heroViewport, [-200, 0], { ms: 250 }); await d.wait(600); return d.eval(carousel('hero')); });
			await step(snap, 'swipe right', async () => { await d.drag(heroViewport, [200, 0], { ms: 250 }); await d.wait(600); return d.eval(carousel('hero')); });
			await step(snap, 'fast flick left', async () => { await d.drag(heroViewport, [-260, 0], { ms: 70 }); await d.wait(900); return d.eval(carousel('hero')); });
			await step(snap, 'slow short drag left (less than half)', async () => { await d.drag(heroViewport, [-60, 0], { ms: 600 }); await d.wait(700); return d.eval(carousel('hero')); });
			await step(snap, 'vertical swipe up from the slide (page must scroll)', async () => {
				const before = await d.eval(carousel('hero'));
				await d.drag(heroViewport, [10, -160], { ms: 300 }); await d.wait(500);
				return { before, after: await d.eval(carousel('hero')) };
			});
			await step(snap, 'vertical swipe down from the slide', async () => {
				const before = await d.eval(carousel('hero'));
				await show(d, heroViewport); await d.wait(300);
				await d.drag(heroViewport, [-10, 160], { ms: 300 }); await d.wait(500);
				return { before, after: await d.eval(carousel('hero')) };
			});
			await step(snap, 'diagonal swipe (mostly vertical)', async () => {
				await show(d, heroViewport); await d.wait(300);
				const before = await d.eval(carousel('hero'));
				await d.drag(heroViewport, [-70, -140], { ms: 300 }); await d.wait(600);
				return { before, after: await d.eval(carousel('hero')) };
			});
			await step(snap, 'tap next button', async () => {
				await show(d, 'js:$carousel("hero").querySelector("[data-carousel-next]")');
				await d.tap('js:$carousel("hero").querySelector("[data-carousel-next]")'); await d.wait(700);
				return d.eval(carousel('hero'));
			});
		} },
		{ name: 'carousel hero: long press and double tap', url: '/docs/carousel', fresh: true, async run(d, snap) {
			await show(d, heroViewport); await d.wait(400);
			await step(snap, 'long press on a slide', async () => { await d.longPress(heroViewport, 1000); return d.eval(carousel('hero')); });
			await step(snap, 'tap elsewhere after the long press', async () => { await d.tap([8, 8]); return d.eval(carousel('hero')); });
			await step(snap, 'double tap on a slide', async () => { await d.doubleTap(heroViewport); await d.wait(300); return d.eval(carousel('hero')); });
			await step(snap, 'double tap on the next slide edge', async () => { await d.doubleTap(heroViewport, [0.95, 0.5]); await d.wait(600); return d.eval(carousel('hero')); });
			await step(snap, 'swipe still works', async () => { await d.drag(heroViewport, [-200, 0], { ms: 250 }); await d.wait(600); return d.eval(carousel('hero')); });
		} },
		{ name: 'carousel hero: rotate on slide 4', url: '/docs/carousel', fresh: true, async run(d, snap) {
			await show(d, heroViewport); await d.wait(300);
			try {
				await step(snap, 'go to slide 4', async () => {
					const dot = 'js:[...$carousel("hero").querySelectorAll("[data-carousel-slide-trigger]")][4]';
					await d.tap(dot); await d.wait(900);
					return d.eval(carousel('hero'));
				});
				await step(snap, 'landscape', async () => {
					await rotated(d, 'LANDSCAPE');
					return { ...(await d.eval(carousel('hero'))), view: await d.eval('[innerWidth, innerHeight]'), item: await d.eval('$box($carousel("hero").querySelector("[data-carousel-item][data-current]"))'), viewport: await d.eval('$box($carousel("hero").querySelector("[data-carousel-viewport]"))') };
				});
				await step(snap, 'portrait again', async () => {
					await rotated(d, 'PORTRAIT');
					return { ...(await d.eval(carousel('hero'))), view: await d.eval('[innerWidth, innerHeight]'), item: await d.eval('$box($carousel("hero").querySelector("[data-carousel-item][data-current]"))'), viewport: await d.eval('$box($carousel("hero").querySelector("[data-carousel-viewport]"))') };
				});
			} finally { await d.rotate('PORTRAIT').catch(() => {}); await d.wait(800); }
		} },
		{ name: 'carousel loop: wrap', url: '/docs/carousel', fresh: true, async run(d, snap) {
			const viewport = 'js:$carousel("loop").querySelector("[data-carousel-viewport]")';
			await show(d, viewport); await d.wait(500);
			await step(snap, 'start', () => d.eval(carousel('loop')));
			await step(snap, 'swipe right at the first slide (wrap to the last)', async () => { await d.drag(viewport, [200, 0], { ms: 250 }); await d.wait(900); return d.eval(carousel('loop')); });
			await step(snap, 'swipe left (wrap to the first)', async () => { await d.drag(viewport, [-200, 0], { ms: 250 }); await d.wait(900); return d.eval(carousel('loop')); });
			await step(snap, 'swipe left x3', async () => {
				for (let i = 0; i < 3; i++) { await d.drag(viewport, [-200, 0], { ms: 250 }); await d.wait(700); }
				return d.eval(carousel('loop'));
			});
			await step(snap, 'fast flick left', async () => { await d.drag(viewport, [-260, 0], { ms: 70 }); await d.wait(1000); return d.eval(carousel('loop')); });
			await step(snap, 'tap next 4 times', async () => {
				const next = 'js:$carousel("loop").querySelector("[data-carousel-next]")';
				for (let i = 0; i < 4; i++) await d.tap(next);
				await d.wait(900);
				return d.eval(carousel('loop'));
			});
			await step(snap, 'vertical swipe (page scrolls, slide stays)', async () => {
				const before = await d.eval(carousel('loop'));
				await d.drag(viewport, [0, -150], { ms: 300 }); await d.wait(600);
				return { before, after: await d.eval(carousel('loop')) };
			});
		} },
		{ name: 'carousel vertical: chain to the page', url: '/docs/carousel', fresh: true, async run(d, snap) {
			const viewport = 'js:$carousel("vertical").querySelector("[data-carousel-viewport]")';
			const next = 'js:$carousel("vertical").querySelector("[data-carousel-next]")';
			const previous = 'js:$carousel("vertical").querySelector("[data-carousel-previous]")';
			await show(d, viewport); await d.wait(500);
			await step(snap, 'start', () => d.eval(carousel('vertical')));
			await step(snap, 'drag up on the first slides (the carousel moves)', async () => { await d.drag(viewport, [0, -90], { ms: 300 }); await d.wait(700); return d.eval(carousel('vertical')); });
			await step(snap, 'drag down at the first position (chain to the page, scrollY goes down)', async () => {
				await d.tap(previous); await d.wait(700);
				const before = await d.eval(carousel('vertical'));
				await d.drag(viewport, [0, 120], { ms: 300 }); await d.wait(700);
				return { before, after: await d.eval(carousel('vertical')) };
			});
			await step(snap, 'go back to the first slide and drag down (chain to the page)', async () => {
				await show(d, viewport); await d.wait(300);
				for (let i = 0; i < 5; i++) await d.tap(previous);
				await d.wait(900);
				const before = await d.eval(carousel('vertical'));
				await d.drag(viewport, [0, 120], { ms: 300 }); await d.wait(800);
				return { before, after: await d.eval(carousel('vertical')) };
			});
			await step(snap, 'go to the last slide', async () => {
				await show(d, viewport); await d.wait(300);
				for (let i = 0; i < 5; i++) await d.tap(next);
				await d.wait(900);
				return d.eval(carousel('vertical'));
			});
			await step(snap, 'drag up at the last slide (chain to the page)', async () => {
				await show(d, viewport); await d.wait(300);
				const before = await d.eval(carousel('vertical'));
				await d.drag(viewport, [0, -120], { ms: 300 }); await d.wait(800);
				return { before, after: await d.eval(carousel('vertical')) };
			});
			await step(snap, 'flick up at the last slide', async () => {
				await show(d, viewport); await d.wait(300);
				const before = await d.eval(carousel('vertical'));
				await d.drag(viewport, [0, -220], { ms: 80 }); await d.wait(1400);
				return { before, after: await d.eval(carousel('vertical')) };
			});
		} },

		// ---- 2. Scheduler
		{ name: 'scheduler week: tap and handles', url: '/docs/scheduler', fresh: true, async run(d, snap) {
			await show(d, 'js:$grid(0)'); await d.wait(300);
			await step(snap, 'week view', async () => { await d.tap('js:$btn(0, "week")'); await d.wait(900); return d.eval('$root(0).querySelector("[data-scheduler-heading]").innerText'); });
			await show(d, 'js:$grid(0)');
			await d.eval('$center($ev(0, "Lunch with Ana"))'); await d.wait(400);
			await step(snap, 'before', () => d.eval(sched(0, 'Lunch with Ana')));
			await step(snap, 'tap an event (handles appear)', async () => { await d.tap(ev(0, 'Lunch with Ana')); await d.wait(300); return d.eval(sched(0, 'Lunch with Ana')); });
			await step(snap, 'the handles', async () => ({
				start: await d.eval(`$box($ev(0, "Lunch with Ana").querySelector('[data-scheduler-resize="start"]'))`),
				end: await d.eval(`$box($ev(0, "Lunch with Ana").querySelector('[data-scheduler-resize="end"]'))`)
			}));
			await step(snap, 'drag the end handle down', async () => { await d.drag(handle(0, 'Lunch with Ana', 'end'), [0, 44], { ms: 400 }); await d.wait(500); return d.eval(sched(0, 'Lunch with Ana')); });
			await step(snap, 'drag the start handle up', async () => {
				await d.eval('window.__moves = 0; addEventListener("pointermove", () => { window.__moves++; }, true)');
				await d.drag(handle(0, 'Lunch with Ana', 'start'), [0, -22], { ms: 400 }); await d.wait(500);
				const first = await d.eval(sched(0, 'Lunch with Ana'));
				return { first, moves: await d.eval('window.__moves'), handle: await d.eval('(() => { const r = $ev(0, "Lunch with Ana").querySelector(\'[data-scheduler-resize="start"]\').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); })()') };
			});
			await step(snap, 'drag the start handle up again, further', async () => { await d.drag(handle(0, 'Lunch with Ana', 'start'), [0, -44], { ms: 600 }); await d.wait(500); return d.eval(sched(0, 'Lunch with Ana')); });
			await step(snap, 'tap an empty slot (handles go away)', async () => {
				const [x, y, w, h] = await d.rect(ev(0, 'Lunch with Ana'));
				await d.tap([x + w / 2, y - 80]); await d.wait(300);
				return d.eval(sched(0, 'Lunch with Ana'));
			});
		} },
		{ name: 'scheduler week: swipe, hold and move', url: '/docs/scheduler', fresh: true, async run(d, snap) {
			await show(d, 'js:$grid(0)'); await d.wait(300);
			await d.tap('js:$btn(0, "week")'); await d.wait(900);
			await show(d, 'js:$grid(0)');
			await d.eval('$center($ev(0, "Interview"))'); await d.wait(400);
			await step(snap, 'before', () => d.eval(sched(0, 'Interview')));
			await step(snap, 'swipe up from the edge of an unselected event (the grid scrolls, no drag)', async () => {
				const before = await d.eval(sched(0, 'Interview'));
				await d.drag(ev(0, 'Interview'), [0, -120], { ms: 350, at: [0.5, 0.85] }); await d.wait(500);
				return { before, after: await d.eval(sched(0, 'Interview')) };
			});
			await d.eval('$center($ev(0, "Interview"))'); await d.wait(400);
			await step(snap, 'swipe sideways from an unselected event (the grid scrolls sideways)', async () => {
				const before = await d.eval(sched(0, 'Interview'));
				await d.drag(ev(0, 'Interview'), [-70, 0], { ms: 350 }); await d.wait(500);
				return { before, after: await d.eval(sched(0, 'Interview')) };
			});
			await d.eval('$center($ev(0, "Interview"))'); await d.wait(400);
			await step(snap, 'long press on an unselected event, no move (no callout, no selection)', async () => {
				await d.longPress(ev(0, 'Interview'), 800);
				return d.eval(sched(0, 'Interview'));
			});
			await d.eval('$center($ev(0, "Retro"))'); await d.wait(400);
			await step(snap, 'hold 350 ms, then move down 66 px (the event moves, the page stays)', async () => {
				const before = await d.eval(sched(0, 'Retro'));
				await d.drag(ev(0, 'Retro'), [0, 66], { hold: 350, ms: 600 }); await d.wait(700);
				return { before, after: await d.eval(sched(0, 'Retro')) };
			});
			await d.eval('$center($ev(0, "Lunch with Ana"))'); await d.wait(400);
			await step(snap, 'hold 350 ms, then move to the next day', async () => {
				const before = await d.eval(sched(0, 'Lunch with Ana'));
				await d.drag(ev(0, 'Lunch with Ana'), [80, 0], { hold: 350, ms: 600 }); await d.wait(700);
				return { before, after: await d.eval(sched(0, 'Lunch with Ana')) };
			});
			await step(snap, 'tap an event after the moves', async () => { await d.tap(ev(0, 'Lunch with Ana')); await d.wait(300); return d.eval(sched(0, 'Lunch with Ana')); });
		} },
		{ name: 'scheduler week: flicks and double taps', url: '/docs/scheduler', fresh: true, async run(d, snap) {
			await show(d, 'js:$grid(0)'); await d.wait(300);
			await d.tap('js:$btn(0, "week")'); await d.wait(900);
			await show(d, 'js:$grid(0)');
			await d.eval('(() => { const g = $grid(0); g.scrollTop = 0; g.scrollLeft = 0; })()'); await d.wait(400);
			const grid = 'js:$grid(0)';
			await step(snap, 'flick up on the grid (momentum)', async () => fling(d, grid, [0, -300], { at: [0.75, 0.6], expr: '$grid(0)' }));
			await step(snap, 'flick down on the grid', async () => fling(d, grid, [0, 300], { at: [0.75, 0.6], expr: '$grid(0)' }));
			await d.eval('(() => { const g = $grid(0); g.scrollTop = 0; g.scrollLeft = 0; })()'); await d.wait(400);
			await step(snap, 'flick sideways on the grid (momentum)', async () => fling(d, grid, [-260, 0], { at: [0.75, 0.6], expr: '$grid(0)', axis: 'x' }));
			await d.eval('$center($ev(0, "Interview"))'); await d.wait(400);
			await step(snap, 'double tap on an event (no zoom)', async () => { await d.doubleTap(ev(0, 'Interview')); await d.wait(400); return d.eval(sched(0, 'Interview')); });
			await step(snap, 'double tap on an empty slot (no zoom)', async () => {
				const [x, y, w] = await d.rect(ev(0, 'Interview'));
				await d.doubleTap([x + w / 2, y - 80]); await d.wait(500);
				return d.eval(sched(0, 'Interview'));
			});
			await step(snap, 'tap on an empty slot', async () => {
				const [x, y, w] = await d.rect(ev(0, 'Interview'));
				await d.tap([x + w / 2 + 80, y - 120]); await d.wait(500);
				return d.eval(sched(0, 'Interview'));
			});
			await step(snap, 'flick the page from the header of the demo', async () => fling(d, 'js:$root(0).querySelector("[data-scheduler-heading]")', [0, -250], { expr: '$scroller()' }));
		} },
		{ name: 'scheduler month: day label', url: '/docs/scheduler', fresh: true, async run(d, snap) {
			await show(d, 'js:$grid(0)'); await d.wait(300);
			await step(snap, 'month view', async () => { await d.tap('js:$btn(0, "month")'); await d.wait(900); return d.eval('$root(0).querySelector("[data-scheduler-heading]").innerText'); });
			const label = (n) => `js:[...$root(0).querySelectorAll("[data-scheduler-day-label]")].find((e) => e.textContent.trim() === "${n}" && e.getClientRects().length)`;
			await show(d, 'js:$root(0).querySelector("[data-scheduler-month-grid]")'); await d.wait(300);
			await step(snap, 'tap the label of the 11th', async () => {
				await d.tap(label(11)); await d.wait(900);
				return { heading: await d.eval('$root(0).querySelector("[data-scheduler-heading]").innerText'), pressed: await d.eval('[...$root(0).querySelectorAll("button[aria-pressed=true]")].map((b) => b.textContent.trim())') };
			});
			await step(snap, 'month again, double tap on a day cell', async () => {
				await d.tap('js:$btn(0, "month")'); await d.wait(900);
				await show(d, 'js:$root(0).querySelector("[data-scheduler-month-grid]")'); await d.wait(300);
				const [x, y, w, h] = await d.rect('js:$root(0).querySelector("[data-scheduler-month-grid]")');
				await d.doubleTap([x + w * 0.6, y + h * 0.6]); await d.wait(600);
				return { page: await d.eval('$page()'), heading: await d.eval('$root(0).querySelector("[data-scheduler-heading]").innerText'), events: await d.eval('$root(0).querySelectorAll("[data-scheduler-event]:not([data-preview])").length') };
			});
			await step(snap, 'vertical flick on the month grid (the grid or the page scrolls)', async () => {
				await show(d, 'js:$root(0).querySelector("[data-scheduler-month-grid]")'); await d.wait(300);
				const before = await d.eval('({ grid: Math.round($root(0).querySelector("[data-scheduler-month-grid]").scrollTop), y: $pageY() })');
				const result = await fling(d, 'js:$root(0).querySelector("[data-scheduler-month-grid]")', [0, -300], { at: [0.7, 0.7], expr: '$root(0).querySelector("[data-scheduler-month-grid]")' });
				return { before, result };
			});
			await step(snap, 'tap an event in the month', async () => {
				await show(d, ev(0, 'Team sync')).catch(() => {});
				await d.tap(ev(0, 'Team sync')); await d.wait(400);
				return d.eval(sched(0, 'Team sync'));
			});
		} },
		{ name: 'scheduler overlap: events at the same time', url: '/docs/scheduler', fresh: true, async run(d, snap) {
			await show(d, 'js:$grid(2)'); await d.wait(400);
			await step(snap, 'before', () => d.eval(sched(2, 'Planning')));
			await step(snap, 'tap the front event (Planning)', async () => { await d.tap(ev(2, 'Planning'), [0.8, 0.5]); await d.wait(300); return d.eval(sched(2, 'Planning')); });
			await step(snap, 'tap the event behind (Team sync, the visible strip)', async () => { await d.tap(ev(2, 'Team sync'), [0.1, 0.25]); await d.wait(300); return { sync: await d.eval(sched(2, 'Team sync')), planning: await d.eval(sched(2, 'Planning')) }; });
			await step(snap, 'tap the three events at 13:00 (Lunch, Release notes, Call with Leo)', async () => {
				const titles = [];
				for (const [title, at] of [['Lunch', [0.1, 0.3]], ['Release notes', [0.5, 0.5]], ['Call with Leo', [0.9, 0.5]]]) { await d.tap(ev(2, title), at); titles.push((await d.eval(sched(2, title))).activeTitle); }
				return titles;
			});
			await step(snap, 'what a tap on Release notes would hit while Lunch is active', async () => {
				await d.tap(ev(2, 'Lunch'), [0.1, 0.3]);
				const hit = await d.eval(`(() => { const r = $ev(2, 'Release notes').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('[data-scheduler-event]'); return { hit: e?.innerText.replace(/\\s+/g, ' ').slice(0, 20), active: $root(2).querySelector('[data-handles-active]')?.innerText.slice(0, 12) }; })()`);
				await d.tap([8, 8]);
				return hit;
			});
			await step(snap, 'tap empty time, then tap Release notes', async () => {
				const [x, y, w, h] = await d.rect('js:$grid(2)');
				await d.tap([x + w - 20, y + h - 10]); await d.wait(300);
				await d.tap(ev(2, 'Release notes'), [0.5, 0.5]); await d.wait(300);
				return d.eval(sched(2, 'Release notes'));
			});
			await step(snap, 'swipe up from an unselected event (the page scrolls)', async () => {
				const before = await d.eval(sched(2, 'Budget'));
				await d.drag(ev(2, 'Budget'), [0, -140], { ms: 350, at: [0.7, 0.85] }); await d.wait(500);
				return { before, after: await d.eval(sched(2, 'Budget')) };
			});
			await show(d, 'js:$grid(2)'); await d.wait(400);
			await step(snap, 'hold and move an event down', async () => {
				const before = await d.eval(sched(2, 'Design review'));
				await d.drag(ev(2, 'Design review'), [0, 44], { hold: 350, ms: 500, at: [0.8, 0.5] }); await d.wait(700);
				return { before, after: await d.eval(sched(2, 'Design review')) };
			});
		} },

		// ---- 4. Scroll area
		{ name: 'scroll area: flick momentum and chaining', url: '/docs/scroll-area', fresh: true, async run(d, snap) {
			const viewport = 'js:document.querySelectorAll("[data-scroll-area-viewport]")[0]';
			await show(d, viewport); await d.wait(400);
			await step(snap, 'before', () => d.eval('({ top: document.querySelectorAll("[data-scroll-area-viewport]")[0].scrollTop, max: document.querySelectorAll("[data-scroll-area-viewport]")[0].scrollHeight - document.querySelectorAll("[data-scroll-area-viewport]")[0].clientHeight, page: $page() })'));
			await step(snap, 'fast flick up (momentum after the finger lifts)', async () => fling(d, viewport, [0, -220], { ms: 80, at: [0.4, 0.8], expr: 'document.querySelectorAll("[data-scroll-area-viewport]")[0]', settle: 2200 }));
			await step(snap, 'slow drag up (no momentum)', async () => fling(d, viewport, [0, -100], { ms: 900, at: [0.4, 0.8], expr: 'document.querySelectorAll("[data-scroll-area-viewport]")[0]', settle: 1000 }));
			await step(snap, 'flick down', async () => fling(d, viewport, [0, 220], { ms: 80, at: [0.4, 0.2], expr: 'document.querySelectorAll("[data-scroll-area-viewport]")[0]', settle: 2200 }));
			await step(snap, 'at the end of the area, flick up chains to the page', async () => {
				await d.eval('(() => { const v = document.querySelectorAll("[data-scroll-area-viewport]")[0]; v.scrollTop = v.scrollHeight; })()'); await d.wait(500);
				await show(d, viewport); await d.wait(300);
				const r = await fling(d, viewport, [0, -250], { ms: 90, at: [0.4, 0.8], expr: 'document.querySelectorAll("[data-scroll-area-viewport]")[0]', settle: 1500 });
				return { area: r, page: await d.eval('$page()') };
			});
			await step(snap, 'at the top of the area, a swipe down chains to the page', async () => {
				await d.eval('document.querySelectorAll("[data-scroll-area-viewport]")[0].scrollTop = 0'); await d.wait(400);
				await show(d, viewport); await d.wait(300);
				const before = await d.eval('$page()');
				const r = await fling(d, viewport, [0, 250], { ms: 90, at: [0.4, 0.2], expr: 'document.querySelectorAll("[data-scroll-area-viewport]")[0]', settle: 1500 });
				return { before, area: r, page: await d.eval('$page()') };
			});
		} },
		{ name: 'scroll area: the track at the right edge', url: '/docs/scroll-area', fresh: true, async run(d, snap) {
			const viewport = 'js:document.querySelectorAll("[data-scroll-area-viewport]")[0]';
			const track = 'js:document.querySelectorAll("[data-scroll-area-scrollbar]")[0]';
			const thumb = 'js:document.querySelectorAll("[data-scroll-area-thumb]")[0]';
			const state = () => d.eval('({ top: Math.round(document.querySelectorAll("[data-scroll-area-viewport]")[0].scrollTop), thumb: $box(document.querySelectorAll("[data-scroll-area-thumb]")[0]), track: $box(document.querySelectorAll("[data-scroll-area-scrollbar]")[0]), page: $page() })');
			await show(d, viewport); await d.wait(400);
			await step(snap, 'before', state);
			await step(snap, 'swipe up that starts on the track strip', async () => { await d.drag(track, [0, -120], { ms: 350, at: [0.5, 0.8] }); await d.wait(600); return state(); });
			await step(snap, 'swipe down that starts on the track strip', async () => { await d.drag(track, [0, 120], { ms: 350, at: [0.5, 0.2] }); await d.wait(600); return state(); });
			await step(snap, 'drag the thumb', async () => { await d.drag(thumb, [0, 80], { ms: 500 }); await d.wait(600); return state(); });
			await step(snap, 'fast flick on the track strip', async () => { await d.drag(track, [0, -200], { ms: 80, at: [0.5, 0.8] }); await d.wait(1500); return state(); });
			await d.eval('document.querySelectorAll("[data-scroll-area-viewport]")[0].scrollTop = 0'); await d.wait(400);
			await step(snap, 'tap on the track below the thumb (no jump)', async () => { await d.tap(track, [0.5, 0.9]); await d.wait(500); return state(); });
			await step(snap, 'tap on the thumb', async () => { await d.tap(thumb); await d.wait(500); return state(); });
			await step(snap, 'long press on the track', async () => { await d.longPress(track, 900, [0.5, 0.6]); return state(); });
		} },
		{ name: 'scroll area: horizontal, both and list', url: '/docs/scroll-area', fresh: true, async run(d, snap) {
			const area = (i) => `js:document.querySelectorAll("[data-scroll-area-viewport]")[${i}]`;
			const expr = (i) => `document.querySelectorAll("[data-scroll-area-viewport]")[${i}]`;
			await show(d, area(1)); await d.wait(400);
			await step(snap, 'horizontal area: flick left', async () => fling(d, area(1), [-220, 0], { ms: 80, at: [0.8, 0.5], expr: expr(1), axis: 'x', settle: 2000 }));
			await step(snap, 'both: flick diagonal', async () => { await show(d, area(2)); await d.wait(300); return fling(d, area(2), [-150, -150], { ms: 90, at: [0.7, 0.7], expr: expr(2), axis: 'y', settle: 2000 }); });
			await step(snap, 'both: sideways flick', async () => fling(d, area(2), [-200, 0], { ms: 90, at: [0.7, 0.5], expr: expr(2), axis: 'x', settle: 2000 }));
			await step(snap, 'list (virtual): flick up', async () => { await show(d, area(3)); await d.wait(300); return fling(d, area(3), [0, -300], { ms: 80, at: [0.4, 0.8], expr: expr(3), settle: 2500 }); });
			await step(snap, 'list: tap an item', async () => { const option = 'js:[...document.querySelectorAll("[aria-label=Patients] [role=option]")].find((e) => e.getClientRects().length)';
				await d.tap(option); await d.wait(400);
				return d.eval('({ selected: document.querySelector("[aria-label=Patients] [role=option][aria-selected=true]")?.textContent?.trim(), page: $page() })'); });
		} },

		// ---- 5. Message list
		{ name: 'message list: keyboard and streaming', url: '/docs/message-list', fresh: true, async run(d, snap) {
			const viewport = 'js:document.querySelectorAll("[data-message-list-viewport]")[0]';
			const composer = 'js:document.querySelector("[contenteditable]")';
			const state = () => d.eval('(() => { const v = document.querySelectorAll("[data-message-list-viewport]")[0]; const c = document.querySelector("[contenteditable]"); return { flow: getComputedStyle(v).flexDirection, flowInner: getComputedStyle(v.firstElementChild || v).flexDirection, fromBottom: Math.round(v.scrollHeight - v.clientHeight - v.scrollTop), top: Math.round(v.scrollTop), listBox: $box(v), composer: $box(c), vv: [Math.round(visualViewport.height), Math.round(visualViewport.offsetTop)], inner: innerHeight, y: $pageY(), items: v.querySelectorAll("[data-message-list-item]").length, focused: document.activeElement === c }; })()');
			await show(d, viewport); await d.wait(500);
			await step(snap, 'start', state);
			await step(snap, 'tap the plan button (the list streams an answer)', async () => {
				await d.tap('js:[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Make a plan"))'); await d.wait(7000);
				return state();
			});
			await step(snap, 'tap the composer (the keyboard opens)', async () => {
				await show(d, composer);
				await d.tap(composer); await d.wait(1800);
				return state();
			});
			if (d.platform === 'android') {
				await step(snap, 'type a message and send it (Enter)', async () => {
					await d.type('hello'); await d.wait(500);
					const typed = await state();
					await d.press('enter'); await d.wait(7500);
					return { typed, sent: await state() };
				});
			}
			await step(snap, 'close the keyboard', async () => {
				if (await d.eval('document.activeElement === document.querySelector("[contenteditable]")')) await d.hideKeyboard().catch(() => {});
				await d.wait(1200);
				return state();
			});
			await step(snap, 'scroll to the top (drag down), then flick', async () => fling(d, viewport, [0, 300], { ms: 80, at: [0.5, 0.15], expr: 'document.querySelectorAll("[data-message-list-viewport]")[0]', settle: 2200 }));
			await step(snap, 'the scroll-to-latest button', async () => {
				const before = await d.eval('({ btn: $box(document.querySelector("[data-message-list-scroll-to-latest]")), hidden: document.querySelector("[data-message-list-scroll-to-latest]")?.hasAttribute("hidden") })');
				await show(d, viewport);
				return before;
			});
			await step(snap, 'tap the scroll-to-latest button', async () => {
				const button = 'js:document.querySelector("[data-message-list-scroll-to-latest]")';
				await d.tap(button); await d.wait(1200);
				const first = await state();
				if (Math.abs(first.top) < 3) return first;
				// The first tap did nothing: tap again, to tell a miss from a defect.
				await d.tap(button); await d.wait(1200);
				return { first, second: await state() };
			});
			await step(snap, 'long press on a message (no stuck selection)', async () => {
				await d.longPress('js:[...document.querySelectorAll("[data-message-list-viewport] [data-message-list-item]")].filter((e) => e.getClientRects().length).at(-2)', 900);
				const held = await d.eval('$page()');
				await d.tap([8, 8]); await d.wait(400);
				return { held, after: await d.eval('$page()') };
			});
		} },
		{ name: 'message list: history and flick', url: '/docs/message-list', fresh: true, async run(d, snap) {
			const viewport = 'js:document.querySelectorAll("[data-message-list-viewport]")[1]';
			const expr = 'document.querySelectorAll("[data-message-list-viewport]")[1]';
			const state = () => d.eval(`(() => { const v = ${expr}; const t = v.getBoundingClientRect().top; const first = [...v.querySelectorAll("[data-message-list-item]")].find((e) => e.getBoundingClientRect().bottom > t + 4); return { fromBottom: Math.round(v.scrollHeight - v.clientHeight - v.scrollTop), top: Math.round(v.scrollTop), items: v.querySelectorAll("[data-message-list-item]").length, firstText: first?.innerText.slice(0, 40), firstOffset: first ? Math.round(first.getBoundingClientRect().top - t) : null, y: $pageY() }; })()`);
			await show(d, viewport); await d.wait(600);
			await step(snap, 'start', state);
			await step(snap, 'flick down to the top (loads older messages)', async () => {
				const r = await fling(d, viewport, [0, 320], { ms: 80, at: [0.5, 0.15], expr, settle: 2500 });
				return { fling: r, state: await state() };
			});
			await step(snap, 'flick down again', async () => {
				const r = await fling(d, viewport, [0, 320], { ms: 80, at: [0.5, 0.15], expr, settle: 2500 });
				return { fling: r, state: await state() };
			});
			await step(snap, 'flick up (momentum)', async () => fling(d, viewport, [0, -320], { ms: 80, at: [0.5, 0.85], expr, settle: 2500 }));
			await step(snap, 'long press on a message, then tap away', async () => {
				await d.longPress('js:[...document.querySelectorAll("[data-message-list-viewport]")[1].querySelectorAll("[data-message-list-item]")].filter((e) => e.getClientRects().length)[2]', 900);
				const held = await d.eval('$page()');
				await d.tap([8, 8]); await d.wait(400);
				return { held, after: await d.eval('$page()') };
			});
		} },

		{ name: 'message list: slow scroll to the top', url: '/docs/message-list', fresh: true, async run(d, snap) {
			const viewport = 'js:document.querySelectorAll("[data-message-list-viewport]")[1]';
			const expr = 'document.querySelectorAll("[data-message-list-viewport]")[1]';
			const view = () => d.eval(`(() => { const v = ${expr}; const t = v.getBoundingClientRect().top; const rows = [...v.querySelectorAll("[data-message-list-item]")].filter((e) => e.getBoundingClientRect().bottom > t); return { top: Math.round(v.scrollTop), head: v.innerText.slice(0, 24).replace(/\\s+/g, ' '), first: rows[0]?.innerText.replace(/\\s+/g, ' ').slice(0, 30), offset: rows[0] ? Math.round(rows[0].getBoundingClientRect().top - t) : null, n: v.querySelectorAll("[data-message-list-item]").length, height: v.scrollHeight }; })()`);
			await show(d, viewport); await d.wait(600);
			await step(snap, 'start', view);
			for (let i = 1; i <= 8; i++) await step(snap, `slow drag down ${i}`, async () => { await d.drag(viewport, [0, 240], { ms: 1400, at: [0.5, 0.2] }); await d.wait(900); return view(); });
		} },

		// ---- 6. Chart tooltip
		{ name: 'chart bar: tooltip', url: '/docs/chart-bar', fresh: true, run: tooltip('main [data-mark="bar"] [data-point]', 4) },
		{ name: 'chart line: tooltip', url: '/docs/chart-line', fresh: true, run: tooltip('main [data-mark="line"] [data-point]', 3) },
		{ name: 'chart sankey: tooltip', url: '/docs/chart-sankey', fresh: true, async run(d, snap) {
			const node = (n) => `js:[...document.querySelectorAll('main [data-mark="sankey"] [data-nodes] [data-point]')].filter((e) => e.getClientRects().length)[${n}]`;
			const link = (n) => `js:[...document.querySelectorAll('main [data-mark="sankey"] [data-links] [data-point]')].filter((e) => e.getClientRects().length)[${n}]`;
			await show(d, node(0)); await d.wait(300);
			await step(snap, 'before', () => d.eval('$tip()'));
			await step(snap, 'tap a node', async () => { await d.tap(node(0)); return d.eval('$tip()'); });
			await step(snap, 'tap a link', async () => { await d.tap(link(2)); return d.eval('$tip()'); });
			await step(snap, 'tap another node', async () => { await d.tap(node(4)); return d.eval('$tip()'); });
			await step(snap, 'tap outside the chart', async () => { await d.tap([8, 8]); return d.eval('$tip()'); });
			await step(snap, 'slide across the plot', async () => { await d.drag(node(0), [180, 0], { ms: 700 }); return d.eval('$tip()'); });
			await step(snap, 'vertical swipe from a link', async () => { await show(d, link(2)); const before = await d.eval('$page()'); await d.drag(link(2), [0, -200], { ms: 350 }); return { before, after: await d.eval('$tip()') }; });
			await step(snap, 'double tap on a node', async () => { await show(d, node(0)); await d.doubleTap(node(0)); return d.eval('$tip()'); });
			await step(snap, 'long press on a link', async () => { await d.longPress(link(2), 1000); return d.eval('$tip()'); });
		} },

		// ---- 3. Gantt
		{ name: 'gantt: tap, resize, hold and move', url: '/docs/gantt', fresh: true, async run(d, snap) {
			await show(d, 'js:document.querySelector("[data-gantt-chart]")'); await d.wait(400);
			await d.eval('(() => { const c = document.querySelector("[data-gantt-chart]"); const b = $bar("Wireframes"); const r = b.getBoundingClientRect(), g = c.getBoundingClientRect(); c.scrollLeft += r.left - g.left - g.width / 2 + r.width / 2; })()'); await d.wait(400);
			await step(snap, 'before', () => d.eval('$ganttState("Wireframes")'));
			await step(snap, 'tap a bar (handles appear)', async () => { await d.tap(bar('Wireframes')); await d.wait(300); return d.eval('$ganttState("Wireframes")'); });
			await step(snap, 'the handles', async () => d.eval('[...$bar("Wireframes").querySelectorAll("[data-gantt-resize]")].map($box)'));
			await step(snap, 'drag the end handle right', async () => {
				const before = await d.eval('$ganttState("Wireframes")');
				await d.drag('js:$bar("Wireframes").querySelectorAll("[data-gantt-resize]")[1]', [60, 0], { ms: 400 }); await d.wait(500);
				return { before: before.box, after: await d.eval('$ganttState("Wireframes")') };
			});
			await step(snap, 'hold 350 ms, then move the bar right', async () => {
				await centerBar(d, 'Server');
				const before = await d.eval('$ganttState("Server")');
				await d.drag(bar('Server'), [60, 0], { hold: 350, ms: 600 }); await d.wait(700);
				return { before: before.box, after: await d.eval('$ganttState("Server")') };
			});
			await step(snap, 'swipe up from the edge of an unselected bar (scroll, no drag)', async () => {
				await centerBar(d, 'Interface');
				const before = await d.eval('$ganttState("Interface")');
				await d.drag(bar('Interface'), [0, -120], { ms: 350, at: [0.5, 0.85] }); await d.wait(500);
				return { before, after: await d.eval('$ganttState("Interface")') };
			});
			await step(snap, 'long press on an unselected bar', async () => { await centerBar(d, 'Tests'); await d.longPress(bar('Tests'), 800); return d.eval('$ganttState("Tests")'); });
			await step(snap, 'double tap on a bar (no zoom)', async () => { await centerBar(d, 'Tests'); await d.doubleTap(bar('Tests')); return d.eval('$ganttState("Tests")'); });
		} },
		{ name: 'gantt: scroll and toggle', url: '/docs/gantt', fresh: true, async run(d, snap) {
			const chart = 'js:document.querySelector("[data-gantt-chart]")';
			await show(d, chart); await d.wait(400);
			await d.eval('(() => { const c = document.querySelector("[data-gantt-chart]"); c.scrollLeft = 0; c.scrollTop = 0; })()'); await d.wait(300);
			await step(snap, 'before', () => d.eval('$ganttState("")'));
			await step(snap, 'flick sideways on the chart (momentum)', async () => fling(d, chart, [-280, 0], { at: [0.7, 0.92], expr: 'document.querySelector("[data-gantt-chart]")', axis: 'x' }));
			await step(snap, 'flick back', async () => fling(d, chart, [280, 0], { at: [0.7, 0.92], expr: 'document.querySelector("[data-gantt-chart]")', axis: 'x' }));
			await step(snap, 'flick up on the chart', async () => fling(d, chart, [0, -250], { at: [0.7, 0.92], expr: 'document.querySelector("[data-gantt-chart]")' }));
			await step(snap, 'tap a group toggle (rows go away)', async () => {
				await show(d, chart);
				const before = await d.eval('$ganttState("")');
				await d.tap('[data-gantt-toggle]'); await d.wait(700);
				return { before: { rows: before.rows, bars: before.bars }, after: await d.eval('$ganttState("")'), expanded: await d.eval('document.querySelector("[data-gantt-toggle]").getAttribute("aria-expanded")') };
			});
			await step(snap, 'tap the toggle again', async () => { await d.tap('[data-gantt-toggle]'); await d.wait(700); return d.eval('$ganttState("")'); });
			await step(snap, 'zoom buttons', async () => {
				const before = await d.eval('document.querySelector("[data-gantt-root]").innerText.slice(0, 20)');
				await show(d, 'js:document.querySelector("[data-gantt-root] button")');
				await d.tap('js:document.querySelector("[data-gantt-root] button")'); await d.wait(600);
				return { before, after: await d.eval('$ganttState("")') };
			});
		} }
	]
};
// The one that checks a fix goes first: the first page of a run on a cold browser can be slow.
suite.scenarios.sort((a, b) => Number(b.name.startsWith('scheduler week: tap')) - Number(a.name.startsWith('scheduler week: tap')));
// Another query for each scenario, so that the browser loads the page again.
suite.scenarios.forEach((scenario, index) => { scenario.url += `?s=${index}`; });
export default suite;
