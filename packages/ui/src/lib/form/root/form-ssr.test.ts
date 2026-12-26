// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import FormTest from './form-test.svelte';

describe('Form SSR', () => {
	it('is a plain form that the browser validates, for a page with no JavaScript', () => {
		const { body } = render(FormTest, { props: { method: 'POST', action: '?/save' } });
		const form = body.match(/<form[^>]*>/)![0];
		expect(form).toContain('method="POST"');
		expect(form).toContain('action="?/save"');
		expect(form).not.toContain('novalidate');
		const input = body.match(/<input[^>]*type="email"[^>]*>/)![0];
		expect(input).toContain('name="email"');
		expect(input).toMatch(/ required(="")?[ >]/);
		expect(body).toMatch(/<select[^>]*name="plan"/);
		expect(body).not.toContain('aria-invalid="true"');
	});

	it('writes the errors that the server found, in the fields and in Form.Error', () => {
		const { body } = render(FormTest, {
			props: { rows: ['a'], errors: { email: 'Taken', 'items.0.sku': ['Gone'], '': 'Try later' } }
		});
		const error = (id: string) =>
			body
				.match(new RegExp(`data-testid="${id}"[^>]*>(.*?)</div>`, 's'))![1]
				.replace(/<!--.*?-->/g, '')
				.trim();
		expect(error('email-error')).toBe('Taken');
		expect(error('row-a-error')).toBe('Gone');
		expect(error('form-error')).toBe('Try later');
		expect(error('plan-error')).toBe('');
		const input = body.match(/<input[^>]*type="email"[^>]*>/)![0];
		expect(input).toContain('aria-invalid="true"');
		const describedBy = input.match(/aria-describedby="([^"]*)"/)![1];
		expect(body).toContain(`id="${describedBy}"`);
		expect(describedBy).toMatch(/-field-error$/);
	});
});
