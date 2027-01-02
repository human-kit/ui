// Performs the actions of an interaction with real input.

import { settle } from './browser.mjs';

const TIMEOUT = 4000;
const AWAY = [1270, 790];

const target = (page, action) => page.locator(action.on).first();

// What must happen before the measured input: focus, pointer position, pressed button.
async function prepare(page, action) {
	const element = target(page, action);
	if (action.do === 'press' || action.do === 'type') {
		await element.focus({ timeout: TIMEOUT });
	} else if (action.do === 'drag' || action.do === 'wheel') {
		await element.scrollIntoViewIfNeeded({ timeout: TIMEOUT });
		const box = await element.boundingBox({ timeout: TIMEOUT });
		if (!box) throw new Error(`${action.on} has no box`);
		const from = [box.x + box.width / 2, box.y + box.height / 2];
		await page.mouse.move(...from);
		if (action.do === 'drag') await page.mouse.down();
		return from;
	}
	return null;
}

async function fire(page, action, from) {
	const element = target(page, action);
	switch (action.do) {
		case 'click':
			return element.click({ timeout: TIMEOUT });
		case 'hover':
			return element.hover({ timeout: TIMEOUT });
		case 'press':
			return page.keyboard.press(action.key);
		case 'type':
			return page.keyboard.type(action.text);
		case 'wheel':
			return page.mouse.wheel(...action.by);
		case 'drag':
			await page.mouse.move(from[0] + action.by[0], from[1] + action.by[1], { steps: 8 });
			return page.mouse.up();
		case 'erase':
			await element.focus({ timeout: TIMEOUT });
			await page.keyboard.press('ControlOrMeta+a');
			return page.keyboard.press('Backspace');
		default:
			throw new Error(`unknown action "${action.do}"`);
	}
}

export async function perform(page, action) {
	await fire(page, action, await prepare(page, action));
}

/** The time from the input to the frame that shows its result, or null if it never shows. */
export async function measure(page, interaction) {
	for (const action of interaction.before ?? []) await perform(page, action);
	const from = await prepare(page, interaction);
	await page.evaluate((spec) => window.__bench.arm(spec), {
		action: interaction.do,
		until: interaction.until
	});
	await fire(page, interaction, from);
	return page.evaluate(() => window.__bench.result());
}

/** Goes back to the state before the interaction. */
export async function reset(page, interaction) {
	const { reset: back, until } = interaction;
	if (back === 'away') {
		await page.mouse.move(...AWAY);
		await page.evaluate(() => document.activeElement?.blur());
	} else if (typeof back === 'string') await page.keyboard.press(back);
	else await perform(page, back);
	if (until !== 'change') {
		// An exit transition or a delay can outlast the input.
		await page
			.waitForFunction((selector) => !window.__bench.isThere(selector), until, { timeout: TIMEOUT })
			.catch(() => {});
	}
	await settle(page, 150);
}
