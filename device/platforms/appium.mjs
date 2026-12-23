import { request } from 'node:http';

/** A small client of the Appium server on 127.0.0.1. */
export async function session(udid) {
	// Not `fetch`: it stops after 5 minutes, and the first start of the test agent can take longer.
	const call = async (method, path, body) => {
		const text = await new Promise((resolve, reject) => {
			const data = body && JSON.stringify(body);
			const out = request({ host: '127.0.0.1', port: 4723, path, method, headers: { 'content-type': 'application/json', ...(data && { 'content-length': Buffer.byteLength(data) }) } }, (response) => {
				const parts = [];
				response.on('data', (part) => parts.push(part));
				response.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
			});
			out.on('error', reject);
			out.end(data);
		});
		const { value } = JSON.parse(text);
		if (value?.error) throw new Error(`${path}: ${value.error}: ${value.message}`.slice(0, 600));
		return value;
	};
	const start = () => call('POST', '/session', {
		capabilities: { alwaysMatch: {
			platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': udid, 'appium:bundleId': 'com.apple.mobilesafari',
			'appium:noReset': true, 'appium:connectHardwareKeyboard': false, 'appium:forceSimulatorSoftwareKeyboardPresence': true,
			'appium:wdaLaunchTimeout': 900000, 'appium:wdaConnectionTimeout': 900000, 'appium:newCommandTimeout': 3600,
			'appium:waitForQuiescence': false, 'appium:waitForIdleTimeout': 0
		} }
	});
	// The first start of the test agent can fail on a slow runner.
	const attempt = (left) => start().catch((e) => { console.log('session', String(e).slice(0, 200)); if (!left) throw e; return attempt(left - 1); });
	const { sessionId } = await attempt(3);
	const base = `/session/${sessionId}`;
	const s = {
		call: (method, path, body) => call(method, base + path, body),
		run: (script, args = {}) => call('POST', `${base}/execute/sync`, { script, args: [args] }),
		settings: (settings) => call('POST', `${base}/appium/settings`, { settings }),
		source: () => call('GET', `${base}/source`),
		shot: async () => Buffer.from(await call('GET', `${base}/screenshot`), 'base64'),
		/**
		 * Touches one after the other: [x, y, how long the finger is down, the pause after]. Each touch is
		 * a finger of its own: the test agent makes two touches of the second touch of the same finger.
		 */
		async touches(list) {
			for (let i = 0; i < list.length; i += 5) {
				let start = 0;
				await call('POST', `${base}/actions`, { actions: list.slice(i, i + 5).map(([x, y, down = 50, after = 60], k) => {
					const actions = [
						...(start ? [{ type: 'pause', duration: start }] : []),
						{ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: down }, { type: 'pointerUp', button: 0 }
					];
					start += down + after;
					return { type: 'pointer', id: `finger${k}`, parameters: { pointerType: 'touch' }, actions };
				}) });
			}
		},
		find: (using, value) => call('POST', `${base}/elements`, { using, value }).then((list) => list.map((e) => Object.values(e)[0])),
		rect: (id) => call('GET', `${base}/element/${id}/rect`),
		click: (id) => call('POST', `${base}/element/${id}/click`, {})
	};
	return s;
}
