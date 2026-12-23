// The host adds this script to each page. A page can add its own commands and state with
// `window.__device = { commands: { name(args) {} }, state() {} }` and tell a change with
// `window.__devicePush()`.
(() => {
	const run = window.__deviceRun;
	let done = 0;
	let reply = null;
	let log = [];
	let errors = [];
	let timer = 0;
	let last = '';
	// The longest time from an event of the system to the page, and the longest work after one, in ms.
	let delay = 0;
	let work = 0;

	const box = (element) => {
		const { left, top, width, height } = element.getBoundingClientRect();
		return [left, top, width, height].map((n) => Math.round(n * 10) / 10);
	};

	function state() {
		const view = window.visualViewport;
		return {
			done, reply, log, errors, timing: [Math.round(delay), Math.round(work)],
			url: location.pathname,
			viewport: { inner: [innerWidth, innerHeight], visual: [view?.width, view?.height, view?.offsetTop, view?.pageTop, view?.scale].map(Math.round), ratio: devicePixelRatio, scroll: Math.round(scrollY) },
			agent: navigator.userAgent,
			page: window.__device?.state?.() ?? null
		};
	}

	function push() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			const body = JSON.stringify(state());
			if (body === last) return;
			last = body;
			fetch(`/__device/state?run=${run}`, { method: 'POST', body }).catch(() => (last = ''));
		}, 50);
	}
	window.__devicePush = push;

	const measure = (e) => {
		const now = performance.now();
		delay = Math.max(delay, now - e.timeStamp);
		const channel = new MessageChannel();
		channel.port1.onmessage = () => { work = Math.max(work, performance.now() - now); };
		channel.port2.postMessage(0);
	};
	addEventListener('keydown', measure, true);
	addEventListener('input', measure, true);
	for (const type of ['keydown', 'beforeinput', 'input', 'compositionstart', 'compositionupdate', 'compositionend', 'paste', 'copy', 'cut', 'contextmenu'])
		addEventListener(type, (e) => {
			log.push([type, e.inputType ?? e.key ?? '', type === 'keydown' ? `${e.keyCode}${e.shiftKey ? ' shift' : ''}` : '', e.data ?? ''].filter(Boolean).join(' '));
			push();
		}, true);
	for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click'])
		addEventListener(type, (e) => {
			log.push(`${type} ${Math.round(e.clientX)},${Math.round(e.clientY)} ${e.pointerType ?? ''}`);
			push();
		}, true);
	document.addEventListener('selectionchange', push);
	visualViewport?.addEventListener('resize', push);
	visualViewport?.addEventListener('scroll', push);
	for (const type of ['resize', 'focus', 'blur', 'scroll']) addEventListener(type, push, true);
	addEventListener('error', (e) => { errors.push(e.message); push(); });
	addEventListener('unhandledrejection', (e) => { errors.push(String(e.reason)); push(); });

	const commands = {
		clearLog() { log = []; errors = []; delay = 0; work = 0; return true; },
		/** Runs JavaScript in the page and gives the result, which must be JSON. */
		eval({ code }) { return (0, eval)(code); },
		/** The box of the first visible element that a selector finds: left, top, width, height. */
		rect({ selector, scroll }) {
			const element = [...document.querySelectorAll(selector)].find((e) => e.getClientRects().length);
			if (!element) return null;
			if (scroll) element.scrollIntoView({ block: 'center', behavior: 'instant' });
			return box(element);
		},
		/** A layer over the page takes the next touch, so that the driver can learn where the page is. */
		calibrate() {
			const layer = document.createElement('div');
			layer.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none';
			const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
			for (const type of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click']) layer.addEventListener(type, stop, { passive: false });
			// No click comes after a touch that is prevented.
			layer.addEventListener('pointerup', () => setTimeout(() => layer.remove(), 150));
			setTimeout(() => layer.remove(), 4000);
			(document.querySelector('dialog[open]') ?? document.body).append(layer);
			return true;
		}
	};

	async function poll() {
		for (;;) {
			try {
				const next = await (await fetch(`/__device/command?run=${run}&done=${done}`)).json();
				if (!next.id) { await new Promise((r) => setTimeout(r, 20)); continue; }
				try {
					reply = (await (window.__device?.commands?.[next.type] ?? commands[next.type])(next.args)) ?? null;
				} catch (error) {
					reply = { error: String(error) };
				}
				done = next.id;
				push();
			} catch {
				await new Promise((r) => setTimeout(r, 300));
			}
		}
	}
	addEventListener('DOMContentLoaded', () => { push(); poll(); });
})();
