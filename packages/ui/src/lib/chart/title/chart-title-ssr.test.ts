import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import TitleTest from './title-test.svelte';

it('names the plot with the title in the HTML of a server', () => {
	expect(render(TitleTest).body).toContain('aria-labelledby="chart-sales-title"');
	const { body } = render(TitleTest, { props: { id: 'mine' } });
	expect(body).toContain('<figcaption id="mine"');
	expect(body).toContain('aria-labelledby="mine"');
	expect(body).not.toContain('chart-sales-title');
});
