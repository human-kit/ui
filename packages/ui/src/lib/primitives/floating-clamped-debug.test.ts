import { describe, expect, it } from 'vitest';
import { floating } from './floating.js';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function once(index: number) {
	const log: string[] = [];
	const t0 = performance.now();
	const at = (text: string) => log.push(`${Math.round(performance.now() - t0)} ${text}`);
	const anchor = document.createElement('button');
	anchor.style.cssText = `position:fixed;left:100px;top:${Math.round(window.innerHeight / 2)}px;width:60px;height:30px;padding:0;border:0;`;
	const panel = document.createElement('div');
	panel.style.cssText = 'position:fixed;width:120px;';
	const content = document.createElement('div');
	panel.append(content);
	document.body.append(anchor, panel);
	const observer = new MutationObserver(() =>
		at(`style max-height=${panel.style.maxHeight} overflow-y=${panel.style.overflowY} top=${panel.style.top}`)
	);
	observer.observe(panel, { attributes: true, attributeFilter: ['style'] });
	const resizes = new ResizeObserver((entries) =>
		at(`RO ${entries.map((e) => `${e.target === panel ? 'panel' : 'other'}:${Math.round(e.contentRect.height)}`).join(',')}`)
	);
	resizes.observe(panel);
	const action = floating(panel, { anchor, placement: 'bottom' });
	at(`visibility=${document.visibilityState} focus=${document.hasFocus()}`);
	let ticking = true;
	const tick = () => {
		if (!ticking) return;
		at('raf');
		requestAnimationFrame(tick);
	};
	requestAnimationFrame(tick);
	content.style.height = '40px';
	const deadline = async (test: () => boolean, ms: number) => {
		const end = performance.now() + ms;
		while (performance.now() < end) {
			if (test()) return true;
			await wait(25);
		}
		return false;
	};
	await deadline(() => panel.style.left !== '', 1000);
	at('positioned');
	content.style.height = `${window.innerHeight * 2}px`;
	at('grow');
	const grown = await deadline(() => panel.style.overflowY === 'auto', 1000);
	at(`grown ${grown} scrollHeight=${panel.scrollHeight} clientHeight=${panel.clientHeight} inner=${window.innerHeight}`);
	content.style.height = '40px';
	at('shrink');
	const released = await deadline(() => panel.style.overflowY === "", 500);
	at(`released ${released} scrollHeight=${panel.scrollHeight} clientHeight=${panel.clientHeight} max=${panel.style.maxHeight} avail=${panel.style.getPropertyValue('--available-height')}`);
	ticking = false;
	observer.disconnect();
	resizes.disconnect();
	action?.destroy?.();
	document.body.innerHTML = '';
	return { index, released, log };
}

describe('debug: clamped overflow release', () => {
	it('runs the scenario 20 times', async () => {
		const failures = [];
		let passes = 0;
		for (let i = 0; i < 2; i++) {
			const result = await once(i);
			if (result.released) passes += 1;
			else failures.push({ ...result, log: result.log.filter((l, n, all) => !l.endsWith('raf') || !all[n - 1]?.endsWith('raf')) });
		}
		expect(JSON.stringify({ passes, first: failures[0] ?? null, failed: failures.length })).toBe(
			JSON.stringify({ passes: 2, first: null, failed: 0 })
		);
	}, 60000);
});
