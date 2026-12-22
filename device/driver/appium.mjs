/** A small client of the Appium server on 127.0.0.1. */
export async function session(udid) {
	const call = async (method, path, body) => {
		const response = await fetch(`http://127.0.0.1:4723${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(900000) });
		const { value } = await response.json();
		if (value?.error) throw new Error(`${path}: ${value.error}: ${value.message}`.slice(0, 600));
		return value;
	};
	const { sessionId } = await call('POST', '/session', {
		capabilities: { alwaysMatch: {
			platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': udid, 'appium:bundleId': 'com.apple.mobilesafari',
			'appium:noReset': true, 'appium:connectHardwareKeyboard': false, 'appium:forceSimulatorSoftwareKeyboardPresence': true,
			'appium:wdaLaunchTimeout': 600000, 'appium:wdaConnectionTimeout': 600000, 'appium:newCommandTimeout': 3600,
			'appium:waitForQuiescence': false, 'appium:waitForIdleTimeout': 0
		} }
	});
	const base = `/session/${sessionId}`;
	const s = {
		call: (method, path, body) => call(method, base + path, body),
		run: (script, args = {}) => call('POST', `${base}/execute/sync`, { script, args: [args] }),
		settings: (settings) => call('POST', `${base}/appium/settings`, { settings }),
		source: () => call('GET', `${base}/source`),
		shot: async () => Buffer.from(await call('GET', `${base}/screenshot`), 'base64'),
		/** Touches one after the other: [x, y, how long the finger is down, the pause after]. */
		touches: (list) => call('POST', `${base}/actions`, { actions: [{ type: 'pointer', id: 'f', parameters: { pointerType: 'touch' }, actions: list.flatMap(([x, y, down = 50, after = 60]) => [
			{ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: down }, { type: 'pointerUp', button: 0 }, { type: 'pause', duration: after }
		]) }] }),
		find: (using, value) => call('POST', `${base}/elements`, { using, value }).then((list) => list.map((e) => Object.values(e)[0])),
		rect: (id) => call('GET', `${base}/element/${id}/rect`),
		click: (id) => call('POST', `${base}/element/${id}/click`, {})
	};
	return s;
}
