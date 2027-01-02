// Pages for the measurements. No server listens: Playwright answers the requests of a made-up
// origin from memory.

import { chromium } from 'playwright';

const ORIGIN = 'https://bench.invalid/';
// A control without content and without styles has no size, and nobody can click it.
const STYLE =
	'[role=checkbox],[role=switch],[role=radio],[role=slider],[role=separator]{display:inline-block;min-width:16px;min-height:16px}';
const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body><div id="app"></div></body></html>`;
// With these two headers the clock of the page has its full precision.
const HEADERS = {
	'cross-origin-opener-policy': 'same-origin',
	'cross-origin-embedder-policy': 'require-corp'
};

export const launch = ({ timing = false } = {}) =>
	chromium.launch({
		headless: true,
		args: [
			'--force-device-scale-factor=1',
			'--enable-precise-memory-info',
			// Without a frame limit, a timing is not rounded to the next 16 ms.
			...(timing ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])
		]
	});

/** A new context with the built code loaded in an empty page. */
export async function openPage(browser, { js, css = '' }, { run = true } = {}) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.route(`${ORIGIN}**`, (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === '/app.js') {
			return route.fulfill({ contentType: 'text/javascript', headers: HEADERS, body: js });
		}
		if (path === '/') {
			return route.fulfill({ contentType: 'text/html', headers: HEADERS, body: HTML });
		}
		return route.fulfill({ status: 204, headers: HEADERS, body: '' });
	});
	const cdp = await context.newCDPSession(page);
	await cdp.send('HeapProfiler.enable');
	await cdp.send('Performance.enable');
	await page.goto(ORIGIN);
	if (css) await page.addStyleTag({ content: css });
	const load = () => page.addScriptTag({ url: `${ORIGIN}app.js`, type: 'module' });
	if (run) await load();
	return { context, page, cdp, errors, load };
}

export async function memory(cdp) {
	await cdp.send('HeapProfiler.collectGarbage');
	await cdp.send('HeapProfiler.collectGarbage');
	const { usedSize } = await cdp.send('Runtime.getHeapUsage');
	const counters = await cdp.send('Memory.getDOMCounters');
	return { heap: usedSize, nodes: counters.nodes, listeners: counters.jsEventListeners };
}

/** Script, layout and style time of the page so far, in milliseconds. */
export async function cpuTimes(cdp) {
	const { metrics } = await cdp.send('Performance.getMetrics');
	const read = (name) => (metrics.find((metric) => metric.name === name)?.value ?? 0) * 1000;
	return {
		script: read('ScriptDuration'),
		layout: read('LayoutDuration'),
		style: read('RecalcStyleDuration')
	};
}

export const since = (before, after) => ({
	script: after.script - before.script,
	layout: after.layout - before.layout,
	style: after.style - before.style
});

// Two frames and a pause: effects, observers and late layout of a component have run.
export const settle = (page, ms = 50) =>
	page.evaluate(
		(wait) =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, wait)))
			),
		ms
	);
