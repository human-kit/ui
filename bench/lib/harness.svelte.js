// Runs in the page. The measurements call these functions through `window.__bench`.

import { flushSync, mount, unmount } from 'svelte';

// Reading a size forces style and layout, so a timing includes them and does not depend on
// when the next frame comes.
const layout = () => document.body.offsetHeight;

const visible = (element) =>
	element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

function isThere(until) {
	if (until.startsWith('text=')) {
		const text = until.slice(5);
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (node.data.includes(text) && visible(node.parentElement)) return true;
		}
		return false;
	}
	const element = document.querySelector(until);
	return element !== null && visible(element);
}

// The event that starts a measurement.
const STARTS = {
	click: 'pointerdown',
	press: 'keydown',
	type: 'keydown',
	drag: 'pointermove',
	hover: 'pointerover',
	wheel: 'wheel'
};

// What a control holds and no mutation record shows.
const held = () =>
	[...document.querySelectorAll('input,textarea,select')]
		.map((control) => `${control.value}${control.checked}`)
		.join('\n');

const snapshot = () => document.body.innerHTML + held();

/**
 * Waits for the first event of the action and then for `until`. Resolves the time from that
 * event to the frame that shows the result, or null after `timeout`.
 */
function watch({ action, until, timeout = 5000 }) {
	return new Promise((resolve) => {
		let start = null;
		let done = false;
		let observer = null;
		const cleanup = [];
		const listen = (name, handler) => {
			window.addEventListener(name, handler, true);
			cleanup.push(() => window.removeEventListener(name, handler, true));
		};
		const finish = (found) => {
			if (done) return;
			done = true;
			observer?.disconnect();
			for (const undo of cleanup) undo();
			if (!found) return resolve(null);
			requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - start), 0));
		};
		const check = () => {
			if (done) return;
			if (isThere(until)) finish(true);
			else requestAnimationFrame(check);
		};
		// The first change of the DOM, of the value of a control or of a scroll position.
		const observe = () => {
			observer = new MutationObserver(() => finish(true));
			observer.observe(document.documentElement, {
				subtree: true,
				childList: true,
				attributes: true,
				characterData: true
			});
			listen('input', () => finish(true));
			listen('scroll', () => finish(true));
			const before = held();
			const poll = () => {
				if (done) return;
				if (held() !== before) finish(true);
				else requestAnimationFrame(poll);
			};
			requestAnimationFrame(poll);
		};
		const begin = (event) => {
			if (start !== null || (action === 'drag' && event.buttons === 0)) return;
			start = event.timeStamp;
			if (until !== 'change') return void queueMicrotask(check);
			if (action !== 'click') return observe();
			// The pressed state of a button is a change too, and it is gone at the release. What
			// still differs after `click` is the result, also when it came with `pointerdown`.
			const before = snapshot();
			listen('click', () =>
				setTimeout(() => {
					if (snapshot() !== before) finish(true);
					else observe();
				}, 0)
			);
		};
		listen(STARTS[action], begin);
		setTimeout(() => finish(false), timeout);
	});
}

export function start(App) {
	const host = document.getElementById('app');
	let copies = [];
	let pending = null;

	// In a task of the page: what the driver evaluates directly does not count as script time.
	const task = (run) => new Promise((resolve) => setTimeout(() => resolve(run()), 0));

	const actions = {
		mount(count) {
			const begin = performance.now();
			for (let i = 0; i < count; i += 1) {
				const props = $state({ tick: 0 });
				copies.push({ props, instance: mount(App, { target: host, props }) });
			}
			flushSync();
			layout();
			return performance.now() - begin;
		},
		// The time of one update of all the copies, as the mean of `times` updates.
		update(times) {
			const begin = performance.now();
			for (let tick = 1; tick <= times; tick += 1) {
				for (const copy of copies) copy.props.tick = tick;
				flushSync();
				layout();
			}
			return (performance.now() - begin) / times;
		},
		unmount() {
			for (const copy of copies) unmount(copy.instance);
			copies = [];
			flushSync();
			layout();
		}
	};

	window.__bench = {
		mount: (count) => task(() => actions.mount(count)),
		update: (times) => task(() => actions.update(times)),
		unmount: () => actions.unmount(),
		isThere,
		arm(spec) {
			pending = watch(spec);
		},
		result: () => pending
	};
}
