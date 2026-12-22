// Differential tests of the positioning code: for each case, the action that used
// `@floating-ui/dom` and the action of the library position the same panel on the same DOM,
// and all that they write must be equal.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { PLACEMENTS, random } from './harness.js';
import { counter, expectParity, sampled, scenes, VIEWPORT, type Case } from './scenes.js';

// The cases of a test run in one browser task. Firefox and WebKit take about twice as long as
// Chromium for the 2,592 cases of the full matrix, which is more than the default limit.
describe('floating position parity', { timeout: 120_000 }, () => {
	beforeAll(async () => {
		await page.viewport(VIEWPORT.width, VIEWPORT.height);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	afterAll(async () => {
		await page.viewport(414, 896);
		// The iframe scenes leave approximately 2,000 detached frames. All the test files share one
		// page, and with the memory of these frames Chromium closed that page some files later.
		if (server.browser === 'chromium') await cdp().send('HeapProfiler.collectGarbage');
	});

	// Each placement, with each mix of the options, for an anchor at each edge and corner.
	it('gives the same result for the full matrix of options in a plain page', async () => {
		const rng = random(1);
		const list: Case[] = [];
		for (const placement of PLACEMENTS)
			for (const offset of [undefined, 0, 13.5])
				for (const shouldFlip of [true, false])
					for (const collisionPadding of [undefined, 0, 24.5])
						for (const withArrow of [false, true])
							for (const fluid of [false, true])
								for (let repeat = 0; repeat < 3; repeat++)
									list.push({
										...sampled('plain', rng, placement),
										offset,
										shouldFlip,
										collisionPadding,
										withArrow,
										fluid
									});
		await expectParity(list);
	});

	for (const scene of Object.keys(scenes)) {
		it(`gives the same result in the scene: ${scene}`, async () => {
			const rng = random(scene.length * 7919 + scene.charCodeAt(0));
			const list: Case[] = [];
			for (const placement of PLACEMENTS)
				for (let repeat = 0; repeat < 12; repeat++) list.push(sampled(scene, rng, placement));
			await expectParity(list);
		});
	}

	// The two scenes with the most combinations get more cases than the others.
	it.each(['random ancestors', 'iframe'])(
		'gives the same result for many cases: %s',
		async (scene) => {
			const rng = random(4242 + scene.length);
			const list: Case[] = [];
			for (let repeat = 0; repeat < 1500; repeat++) {
				list.push(sampled(scene, rng, PLACEMENTS[repeat % PLACEMENTS.length]));
			}
			await expectParity(list);
		}
	);

	// A panel that is larger than the viewport gets the available space as its maximum size.
	it('gives the same result for a panel larger than the viewport', async () => {
		const rng = random(77);
		const list: Case[] = [];
		for (const placement of PLACEMENTS)
			for (const scene of ['plain', 'scroll container', 'boundary', 'rtl', 'virtual point'])
				for (const panel of [
					[1400, 60],
					[200, 1100],
					[1500, 1200]
				] as const)
					for (const fluid of [true, false])
						list.push({ ...sampled(scene, rng, placement), panel, fluid });
		await expectParity(list);
	});

	// An aligned panel against an anchor smaller than the arrow: the arrow moves the panel.
	it('gives the same result when the arrow can not reach a small anchor', async () => {
		const rng = random(5);
		const list: Case[] = [];
		for (const placement of PLACEMENTS)
			for (let repeat = 0; repeat < 20; repeat++)
				list.push({ ...sampled('virtual point', rng, placement), withArrow: true });
		await expectParity(list);
	});

	// The coordinates go to the device pixel grid: the result must agree at each pixel ratio.
	for (const ratio of [1.25, 1.5, 2, 3]) {
		it(`gives the same result at a device pixel ratio of ${ratio}`, async () => {
			vi.stubGlobal('devicePixelRatio', ratio);
			const rng = random(ratio * 100);
			const list: Case[] = [];
			for (const placement of PLACEMENTS)
				for (const scene of ['plain', 'scaled ancestor', 'scroll container'])
					for (let repeat = 0; repeat < 4; repeat++)
						list.push({ ...sampled(scene, rng, placement), withArrow: repeat % 2 === 0 });
			await expectParity(list);
		});
	}

	// A narrow viewport, as on a phone.
	it('gives the same result in a viewport 390 pixels wide', async () => {
		await page.viewport(390, 700);
		try {
			const rng = random(390);
			const list: Case[] = [];
			for (const placement of PLACEMENTS)
				for (const scene of ['plain', 'rtl', 'virtual point', 'locked body', 'large anchor'])
					for (let repeat = 0; repeat < 6; repeat++) list.push(sampled(scene, rng, placement));
			await expectParity(list);
		} finally {
			await page.viewport(VIEWPORT.width, VIEWPORT.height);
		}
	});

	// Runs last: the tests above must not lose cases without a notice.
	it('compares more than 7000 cases in total', () => {
		expect(counter.cases).toBeGreaterThanOrEqual(7000);
	});
});
