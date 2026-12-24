// @vitest-environment node
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import FileUploadTest from './file-upload-test.svelte';

describe('FileUpload on the server', () => {
	it('writes the files of the server, with their values for the form', () => {
		const { body } = render(FileUploadTest, {
			props: {
				name: 'doc',
				locale: 'es',
				defaultFiles: [{ id: '1', name: 'a.txt', size: 1500, url: '/a.txt' }]
			}
		});
		expect(body).toContain('<b>a.txt</b>');
		expect(body).toMatch(/type="hidden" name="doc" value="\/a\.txt"/);
		expect(body).toContain('1,5 kB');
		expect(body).toMatch(/aria-label="[^"]*a\.txt"/);
	});
});
