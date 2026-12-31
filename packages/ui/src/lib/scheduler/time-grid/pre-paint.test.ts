import { describe, expect, it } from 'vitest';
import { scrollScript } from './pre-paint.js';

describe('scrollScript', () => {
	it('writes the numbers and the date as the arguments of the call', () => {
		expect(scrollScript(480, 0, 1440, '2026-03-11')).toMatch(
			/\(document\.currentScript, 480,0,1440,"2026-03-11"\);<\/script>$/
		);
	});

	it('cannot be ended by a date that has a closing tag', () => {
		const html = scrollScript(0, 0, 1440, '</script><img src=x onerror=alert(1)>');
		// The only closing tag is the one at the end.
		expect(html.indexOf('</script>')).toBe(html.length - '</script>'.length);
		expect(html).toContain('\\u003c/script>');
		// The browser reads the same string back.
		const call = html.slice(html.indexOf('currentScript, ') + 15, -'</script>'.length - 2);
		expect(JSON.parse(call.slice(call.indexOf('"')))).toBe('</script><img src=x onerror=alert(1)>');
	});

	it('writes 0 for a number that is not finite', () => {
		expect(scrollScript(Number.NaN, Infinity, 1440, '2026-03-11')).toContain(
			'currentScript, 0,0,1440,'
		);
	});
});
