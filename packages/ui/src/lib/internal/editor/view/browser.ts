const nav = typeof navigator != 'undefined' ? navigator : null;
const doc = typeof document != 'undefined' ? document : null;
const agent = (nav && nav.userAgent) || '';

export const gecko = /gecko\/(\d+)/i.test(agent) && !/edge?\//i.test(agent);
export const gecko_version = gecko && +(/Firefox\/(\d+)/.exec(agent) || [0, 0])[1];

const _chrome = /Chrome\/(\d+)/.exec(agent);
export const chrome = !!_chrome;
export const chrome_version = _chrome ? +_chrome[1] : 0;
export const safari = !!nav && /Apple Computer/.test(nav.vendor);
export const safari_version = safari
	? Number((/ Version\/(\d+(\.\d+)?)/.exec(agent) || [0, 0])[1])
	: 0;
// Is true for both iOS and iPadOS for convenience
export const ios = safari && (/Mobile\/\w+/.test(agent) || (!!nav && nav.maxTouchPoints > 2));
export const mac = ios || (nav ? /Mac/.test(nav.platform) : false);
export const windows = nav ? /Win/.test(nav.platform) : false;
export const android = /Android \d/.test(agent);
export const webkit = !!doc && 'webkitFontSmoothing' in doc.documentElement.style;
export const webkit_version = webkit ? +(/\bAppleWebKit\/(\d+)/.exec(agent) || [0, 0])[1] : 0;
