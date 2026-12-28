import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import { writeXlsx, xlsxSheet } from './data/xlsx.js';
import { guess, guessByValues, targetsOf, titleLine } from './import/convert.js';
import { en as importEn } from './import/messages.js';
import { readSheets, separatorOf } from './import/read.js';
import type { CsvExportOptions } from './export/index.js';
import Import from './grid-import-test.svelte';
import RoundTrip from './grid-roundtrip-test.svelte';

type Result = {
	rows: Record<string, unknown>[];
	errors: { line: number; key: string; text: string; message: string }[];
	fileName: string | undefined;
};
type Handle = { results: Result[]; start(input: File | string): void };
const handle = () => (window as unknown as { importTest: Handle }).importTest;

const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
const dialog = () => document.querySelector<HTMLElement>('[role=dialog]');
const input = () => document.querySelector<HTMLInputElement>('input[type=file]')!;
const step = () => document.querySelector('.hkg-imp-body')?.getAttribute('data-step');
const csv = (text: string, name = 'orders.csv') => new File([text], name, { type: 'text/csv' });
/** The texts of the rows of the preview. */
const preview = () =>
	[...document.querySelectorAll('.hkg-imp-preview [data-grid-body] [role=row]')].map((row) =>
		[...row.querySelectorAll('[data-column]')].map((cell) => cell.textContent)
	);
const invalid = () =>
	[...document.querySelectorAll<HTMLElement>('.hkg-imp-preview [data-invalid]')].map((cell) => [
		cell.textContent,
		cell.title
	]);

async function open(props: Record<string, unknown> = {}) {
	await page.viewport(1000, 700);
	render(Import, props);
	await userEvent.click(button('Import'));
	await vi.waitFor(() => expect(document.querySelector('.hkg-imp-drop')).not.toBeNull());
}
async function pick(file: File) {
	await userEvent.upload(input(), file);
	await vi.waitFor(() => expect(step()).toBe('columns'));
}
async function check() {
	await userEvent.click(button('Preview'));
	await vi.waitFor(() => expect(preview().length).toBeGreaterThan(0));
}

const FILE = [
	'Client,Total,Quantity,Date,State,Active,Other',
	'Ada,"1,234.50",3,3/9/2024,Settled,yes,x',
	'Grace,-5,two,2/31/2024,Lost,maybe,y',
	',100,1,1/1/2024,Pending,no,z',
	'<img src=x onerror=alert(1)>,7,1,2024-02-01,open,0,'
].join('\n');

describe('Grid import', () => {
	it('takes a file through the columns and the preview to one typed result', async () => {
		await open();
		// The first control has the focus, although the dialog loads its content after it opens.
		await vi.waitFor(() =>
			expect(document.activeElement?.classList.contains('hkg-imp-drop')).toBe(true)
		);
		expect(await axeViolations()).toBe('');
		await pick(csv(FILE));
		await expect.element(page.getByRole('row', { name: /Quantity/ }).first()).toBeVisible();
		expect(await axeViolations()).toBe('');
		await check();
		expect(document.querySelector('.hkg-imp-summary')?.textContent).toBe(
			'4 rows, 2 with problems that will be left out'
		);
		expect(invalid()).toEqual([
			['-5', 'The minimum is 0'],
			['two', 'Not a number'],
			['2/31/2024', 'Not a date'],
			['Lost', 'Not one of the choices'],
			['maybe', 'Not yes or no'],
			['', 'A value is necessary']
		]);
		// The values show as the grid shows them, and a text from the file is only a text.
		expect(preview()[0].slice(0, 7)).toEqual([
			'2',
			'Ada',
			'$1234.5',
			'3',
			'2024-03-09',
			'Settled',
			'Yes'
		]);
		expect(preview()[3][1]).toBe('<img src=x onerror=alert(1)>');
		expect(document.querySelector('.hkg-imp img')).toBeNull();
		expect(await axeViolations()).toBe('');

		await userEvent.click(page.getByRole('checkbox', { name: 'Only rows with problems' }));
		await vi.waitFor(() => expect(preview()).toHaveLength(2));

		await userEvent.click(button('Import 2 rows'));
		await vi.waitFor(() => expect(dialog()).toBeNull());
		const [result] = handle().results;
		expect(result.fileName).toBe('orders.csv');
		expect(result.rows).toEqual([
			{ client: 'Ada', total: 1234.5, qty: 3, date: '2024-03-09', state: 'paid', active: true },
			{
				client: '<img src=x onerror=alert(1)>',
				total: 7,
				qty: 1,
				date: '2024-02-01',
				state: 'open',
				active: false
			}
		]);
		expect(result.errors.map((e) => [e.line, e.key, e.text])).toEqual([
			[3, 'total', '-5'],
			[3, 'qty', 'two'],
			[3, 'date', '2/31/2024'],
			[3, 'state', 'Lost'],
			[3, 'active', 'maybe'],
			[4, 'client', '']
		]);
		// The focus goes back to the button that opened the dialog.
		await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Import'));
	});

	it('says why it does not take a file, by its type and by its size', async () => {
		await open({ limits: { bytes: 2000 } });
		const drop = (file: File) => {
			const data = new DataTransfer();
			data.items.add(file);
			document
				.querySelector('.hkg-imp-drop')!
				.dispatchEvent(
					new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true })
				);
		};
		const reasons = () =>
			[...document.querySelectorAll('.hkg-imp-rejected li')].map((item) =>
				item.textContent!.trim()
			);
		drop(new File(['x'], 'photo.png', { type: 'image/png' }));
		await vi.waitFor(() =>
			expect(reasons()).toEqual(['photo.png is not a permitted type of file'])
		);
		drop(csv('a'.repeat(3000), 'big.csv'));
		await vi.waitFor(() => expect(reasons()).toEqual(['big.csv is larger than 2 kB']));
		expect(step()).toBe('file');
		expect(await axeViolations()).toBe('');
	});

	it('names the file that it cannot read, and removes it', async () => {
		await open();
		await userEvent.upload(input(), new File([new Uint8Array([1, 0, 2, 0])], 'broken.csv'));
		await vi.waitFor(() => expect(document.querySelector('[role=alert]')).not.toBeNull());
		expect(document.querySelector('.hkg-imp-chosen')!.textContent).toContain('broken.csv');
		await userEvent.click(button('Remove broken.csv'));
		await vi.waitFor(() => expect(document.querySelector('.hkg-imp-chosen')).toBeNull());
		expect(document.querySelector('[role=alert]')).toBeNull();
		// The focus goes back to the drop surface.
		await vi.waitFor(() =>
			expect(document.activeElement?.classList.contains('hkg-imp-drop')).toBe(true)
		);
	});

	it('reads pasted cells with a decimal comma and dates with the day first, in Spanish', async () => {
		await page.viewport(1000, 700);
		render(Import, { locale: 'es-AR' });
		await userEvent.click(button('Importar'));
		await vi.waitFor(() => expect(document.querySelector('.hkg-imp-drop')).not.toBeNull());
		const data = new DataTransfer();
		data.setData('text/plain', 'client\ttotal\tdate\nAna\t1.234,50\t05/04/2024\n');
		dialog()!.dispatchEvent(
			new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
		);
		await vi.waitFor(() => expect(step()).toBe('columns'));
		await userEvent.click(button('Vista previa'));
		await userEvent.click(button('Importar 1 fila'));
		await vi.waitFor(() => expect(dialog()).toBeNull());
		expect(handle().results[0]).toEqual({
			rows: [{ client: 'Ana', total: 1234.5, date: '2024-04-05' }],
			errors: [],
			fileName: undefined
		});
	});

	it('lets the user correct the columns, and asks for the required ones', async () => {
		await open();
		await pick(csv('name,amount\nAda,5\nAlan,6'));
		// No title is like a field, so the two first fields are not mapped.
		await expect.element(page.getByText('Choose a column for: Client')).toBeVisible();
		await expect.element(button('Preview')).toBeDisabled();
		await userEvent.click(page.getByRole('combobox', { name: /Column of the file: Client/ }));
		await userEvent.click(page.getByRole('option', { name: 'name' }));
		await userEvent.click(page.getByRole('combobox', { name: /Column of the file: Total/ }));
		await userEvent.click(page.getByRole('option', { name: 'amount' }));
		await check();
		await userEvent.click(button('Import 2 rows'));
		await vi.waitFor(() => expect(handle().results).toHaveLength(1));
		expect(handle().results[0].rows).toEqual([
			{ client: 'Ada', total: 5 },
			{ client: 'Alan', total: 6 }
		]);
	});

	it('loses no line: it shows the columns that stay out, and proposes a pair from the values', async () => {
		await open({ locale: 'en-US' });
		await pick(csv('Client name;Amount;Code\nBakery;1234.56;A1\n;50;A2\n;;A3\n\nCafe;abc;A4'));
		const left = () => document.querySelector('.hkg-imp-left')?.textContent?.trim();
		// Two columns and more than one field are free: no pair is proposed.
		expect(left()).toContain('2 columns of the file are not imported: Amount, Code');
		expect(document.querySelector('.hkg-imp-guess')).toBeNull();
		await check();
		// The line without any content is no row. The one with content only in a column that stays out is.
		expect(document.querySelector('.hkg-imp-summary')?.textContent).toContain(
			'4 rows, 2 with problems'
		);
		expect(preview().map((row) => row[0])).toEqual(['2', '3', '4', '6']);
		expect(invalid()).toEqual([
			['', 'A value is necessary'],
			['', 'A value is necessary']
		]);
		expect(left()).toContain('2 columns of the file are not imported: Amount, Code');
		// One step gives a column to a field, also from the preview, which checks the rows again.
		await userEvent.click(page.getByRole('combobox', { name: 'Assign “Amount”' }));
		await userEvent.click(page.getByRole('option', { name: 'Total' }));
		await vi.waitFor(() => expect(invalid()).toContainEqual(['abc', 'Not a number']));
		expect(left()).toContain('1 column of the file is not imported: Code');
		expect(await axeViolations()).toBe('');
		await userEvent.click(button('Import 1 row'));
		await vi.waitFor(() => expect(handle().results).toHaveLength(1));
		expect(handle().results[0].errors.map((e) => [e.line, e.key])).toEqual([
			[3, 'client'],
			[4, 'client'],
			[6, 'total']
		]);
	});

	it('reads an Excel file with more sheets, with titles below the first line', async () => {
		const cells = (rows: unknown[][], name: string) =>
			xlsxSheet(
				rows.map(([a, b, c]) => ({ a, b, c })) as { a?: string; b?: string; c?: string }[],
				{ name, header: false, columns: ['a', 'b', 'c'] }
			);
		const bytes = await writeXlsx([
			cells(
				[['A report'], [], ['Client', 'Total', 'Date'], ['Ada', 5, new Date(2024, 2, 9)]],
				'One'
			),
			cells(
				[
					['Client', 'Total'],
					['Grace', 7]
				],
				'Two'
			)
		]);
		await open();
		await pick(new File([bytes], 'book.xlsx'));
		await check();
		expect(preview()[0].slice(0, 4)).toEqual(['4', 'Ada', '$5', '2024-03-09']);
		await userEvent.click(button('Back'));
		await userEvent.click(page.getByRole('combobox', { name: /^Sheet/ }));
		await userEvent.click(page.getByRole('option', { name: 'Two' }));
		await check();
		expect(preview()[0].slice(0, 3)).toEqual(['2', 'Grace', '$7']);
	});

	it('refuses other files and files over the limits, and stays usable', async () => {
		await open({ limits: { rows: 2 } });
		const alert = page.getByRole('alert');
		await userEvent.upload(input(), new File(['%PDF-1.4'], 'a.pdf'));
		await vi.waitFor(() =>
			expect(document.querySelector('.hkg-imp-rejected')?.textContent).toContain(
				'a.pdf is not a permitted type of file'
			)
		);
		await userEvent.upload(input(), new File([new Uint8Array([1, 0, 2])], 'a.csv'));
		await expect.element(alert).toHaveTextContent('This is not a file of rows');
		await userEvent.upload(input(), csv('a\n1\n2\n3\n4'));
		await expect.element(alert).toHaveTextContent('too large');
		await userEvent.upload(input(), csv(''));
		await expect.element(alert).toHaveTextContent('no rows');
		await pick(csv('Client\nAda'));
		await expect.element(alert).not.toBeInTheDocument();
	});

	it('keeps the dialog open when the app cannot take the rows, and starts from your code', async () => {
		await page.viewport(1000, 700);
		render(Import, { reject: true, trigger: false, dir: 'rtl' });
		expect(button('Import').query()).toBeNull();
		handle().start(csv('Client,Total\nAda,1'));
		await vi.waitFor(() => expect(step()).toBe('columns'));
		await check();
		await userEvent.click(button('Import 1 row'));
		await expect.element(page.getByRole('alert')).toHaveTextContent('The server said no');
		expect(dialog()).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(dialog()).toBeNull());
	});
});

describe('the CSV of the grid, back into the grid', () => {
	type Trip = {
		items: Record<string, unknown>[];
		results: Result[];
		grid: {
			mounted: boolean;
			exports: { csv(options: CsvExportOptions<never>): Promise<Blob | null> };
		};
		start(file: File): void;
	};
	const trip = () => (window as unknown as { roundTrip: Trip }).roundTrip;

	for (const [locale, words, separator, total] of [
		['en-US', { preview: 'Preview', rows: 'Import 2 rows' }, ',', '1234567.89'],
		['es-AR', { preview: 'Vista previa', rows: 'Importar 2 filas' }, ';', '1234567,89']
	] as const)
		for (const options of [{}, { dates: 'iso' }, { data: 'raw' }] as CsvExportOptions<never>[])
			it(`gives the same rows in ${locale}, with ${JSON.stringify(options)}`, async () => {
				await page.viewport(1000, 700);
				render(RoundTrip, { locale });
				await vi.waitFor(() => expect(trip().grid.mounted).toBe(true));
				const blob = await trip().grid.exports.csv({ ...options, download: false });
				const text = await blob!.text();
				expect(text.split('\r\n')[0].split(separator)).toHaveLength(7);
				expect(text).toContain(`${separator}${total}${separator}`);
				expect(text).not.toContain('$');

				trip().start(new File([blob!], 'orders.csv'));
				await vi.waitFor(() => expect(step()).toBe('columns'));
				await userEvent.click(button(words.preview));
				await userEvent.click(button(words.rows));
				await vi.waitFor(() => expect(trip().results).toHaveLength(1));
				expect(trip().results[0].errors).toEqual([]);
				expect(trip().results[0].rows).toEqual(trip().items);
			});

	it('reads one column of numbers with a decimal comma', async () => {
		const [sheet] = await readSheets('Total\r\n1234,5\r\n-0,5\r\n', {}, undefined, 'es-AR');
		expect(sheet.rows).toEqual([['Total'], ['1234,5'], ['-0,5']]);
	});
});

describe('import helpers', () => {
	it('proposes the one pair that remains, when the values are of the type of the field', async () => {
		const columns = [
			{ id: 'client', accessorKey: 'client', header: 'Client' },
			{ id: 'total', accessorKey: 'total', header: 'Total', importNames: ['Sum due'] }
		];
		const targets = targetsOf(columns, [], [{ client: 'a', total: 1 }]);
		const words = { words: importEn, locale: 'es-AR', timeZone: 'local' as const };
		const rows = [
			['Nombre cliente', 'Importe'],
			['Panadería', '1.234,56'],
			['', '50'],
			['Café', 'abc']
		];
		const mapping = guess(rows[0], targets);
		expect(mapping).toEqual([0, -1]);
		expect(guessByValues(rows, 1, targets, mapping, words)).toEqual([1, 1]);
		// Most of the values are not numbers.
		expect(guessByValues([rows[0], ['a', 'x'], ['b', 'y']], 1, targets, mapping, words)).toBe(
			undefined
		);
		// A column of numbers is not proposed for a text.
		expect(
			guessByValues(
				[
					['x', 'Total'],
					['1', '2']
				],
				1,
				targets,
				[-1, 1],
				words
			)
		).toBe(undefined);
		expect(
			guessByValues(
				[
					['x', 'Total'],
					['Ada', '2']
				],
				1,
				targets,
				[-1, 1],
				words
			)
		).toEqual([0, 0]);
		// Other names of a column.
		expect(guess(['SUM DUE', 'client'], targets)).toEqual([1, 0]);
	});

	it('finds the separator, the line of the titles and the columns', async () => {
		expect(separatorOf('a;b;c\n"1,5";2;3')).toBe(';');
		expect(separatorOf('a\tb\n1,5\t2')).toBe('\t');
		expect(separatorOf('a,b\n1,2')).toBe(',');
		// With a decimal comma, the commas of the numbers and of the texts are not separators.
		expect(separatorOf('a;b\nx, y, z;1,5\nx;2,5', true)).toBe(';');
		expect(separatorOf('Total\n1,5\n2,5', true)).toBe(';');
		expect(separatorOf('a,b,c\n1,2,3', true)).toBe(',');
		const targets = targetsOf(
			[
				{ id: 'email', accessorKey: 'email', header: 'Correo electrónico' },
				{ id: 'name', accessorKey: 'name', header: 'Nombre' }
			],
			[],
			[]
		);
		expect(guess(['NOMBRE completo', 'correo electronico'], targets)).toEqual([1, 0]);
		expect(titleLine([['Informe'], ['Nombre', 'x']], targets)).toBe(1);
		expect(titleLine([['1', '2']], targets)).toBe(-1);
	});

	it('takes the older encoding, and removes the mark that guards a formula', async () => {
		const [latin] = await readSheets(new File([new Uint8Array([0x61, 0x0a, 0xf1])], 'x.csv'));
		expect(latin.rows).toEqual([['a'], ['ñ']]);
		const [guarded] = await readSheets("a\n'=1+1\n'plain");
		expect(guarded.rows).toEqual([['a'], ['=1+1'], ["'plain"]]);
	});
});
