import { bidi, locale, t } from './ui.svelte';

/** A distributor of food: the orders of 2026. All the sections read from here. */
export const products = [
	{ product: 'Yerba mate 1 kg', category: 'almacen', price: 5200 },
	{ product: 'Café en grano 1 kg', category: 'almacen', price: 18400 },
	{ product: 'Aceite de oliva 500 ml', category: 'almacen', price: 9800 },
	{ product: 'Miel pura 500 g', category: 'almacen', price: 6100 },
	{ product: 'Dulce de leche 1 kg', category: 'dulces', price: 7300 },
	{ product: 'Alfajores x 12', category: 'dulces', price: 8900 },
	{ product: 'Chocolate amargo 100 g', category: 'dulces', price: 3400 },
	{ product: 'Malbec reserva 750 ml', category: 'bebidas', price: 11200 },
	{ product: 'Agua mineral x 6', category: 'bebidas', price: 4300 },
	{ product: 'Cerveza artesanal x 6', category: 'bebidas', price: 9600 }
];

export const customers = [
	{ customer: 'Café La Esquina', country: 'Argentina', city: 'Córdoba' },
	{ customer: 'Mercado Don Julio', country: 'Argentina', city: 'Rosario' },
	{ customer: 'Despensa El Ceibo', country: 'Argentina', city: 'Mendoza' },
	{ customer: 'Almacén San Telmo', country: 'Argentina', city: 'Buenos Aires' },
	{ customer: 'Hotel del Puerto', country: 'Uruguay', city: 'Montevideo' },
	{ customer: 'Bodegón La Rambla', country: 'Uruguay', city: 'Colonia' },
	{ customer: 'Emporio Los Andes', country: 'Chile', city: 'Santiago' },
	{ customer: 'Panadería Bellavista', country: 'Chile', city: 'Valparaíso' }
];

export const sellers = ['Lucía Ferreyra', 'Martín Gómez', 'Sofía Arrieta', 'Joaquín Molina'];
export const statuses = ['pendiente', 'pagado', 'enviado', 'entregado', 'anulado'];
export const priorities = ['baja', 'media', 'alta'];

const statusEn = ['Pending', 'Paid', 'Shipped', 'Delivered', 'Cancelled'];
const statusEs = ['Pendiente', 'Pagado', 'Enviado', 'Entregado', 'Anulado'];
export const statusName = (value: string) => {
	const i = statuses.indexOf(value);
	return t(statusEs[i] ?? value, statusEn[i] ?? value);
};
export const priorityName = (value: string) =>
	value === 'alta'
		? t('Alta', 'High')
		: value === 'media'
			? t('Media', 'Medium')
			: t('Baja', 'Low');
export const categoryName = (value: string) =>
	value === 'almacen'
		? t('Almacén', 'Grocery')
		: value === 'dulces'
			? t('Dulces', 'Sweets')
			: t('Bebidas', 'Drinks');

const pad = (n: number) => String(n).padStart(2, '0');
/** A day of 2026, as the text `2026-03-09`. */
export const day = (offset: number) => {
	const date = new Date(Date.UTC(2026, 0, 1 + offset));
	return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

export const money = (value: number) =>
	bidi(
		new Intl.NumberFormat(locale(), {
			style: 'currency',
			currency: 'ARS',
			currencyDisplay: 'narrowSymbol',
			maximumFractionDigits: 0
		}).format(value)
	);
export const whole = (value: number) => bidi(new Intl.NumberFormat(locale()).format(value));
export const percent = (value: number) =>
	bidi(new Intl.NumberFormat(locale(), { style: 'percent' }).format(value / 100));
export const shortDate = (value: string) =>
	bidi(
		new Intl.DateTimeFormat(locale(), {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(new Date(`${value}T00:00:00Z`))
	);

export const amount = (units: number, price: number, discount: number) =>
	Math.round(units * price * (1 - discount / 100));

export const makeOrders = (count = 240) =>
	Array.from({ length: count }, (_, i) => {
		const item = products[(i * 7 + Math.floor(i / 9)) % products.length];
		const client = customers[(i * 5 + Math.floor(i / 7)) % customers.length];
		const units = 2 + ((i * 13) % 46);
		const discount = [0, 0, 5, 10, 0, 15][i % 6];
		const age = Math.floor((i * 353) / count);
		const status = statuses[age > 320 ? i % 3 : i % 11 === 10 ? 4 : i % 7 === 0 ? 1 : 3];
		return {
			id: 1001 + i,
			date: day(age),
			customer: client.customer,
			country: client.country,
			city: client.city,
			product: item.product,
			category: item.category,
			units,
			price: item.price,
			discount,
			total: amount(units, item.price, discount),
			status,
			priority: priorities[(i * 11) % 3],
			seller: sellers[(i * 3 + Math.floor(i / 13)) % sellers.length],
			paid: status !== 'pendiente' && status !== 'anulado',
			rating: 1 + ((i * 3 + Math.floor(i / 5)) % 5),
			urgent: i % 8 === 3,
			notes: i % 9 === 0 ? 'Entregar por la mañana.' : '',
			trend: Array.from({ length: 8 }, (_, month) => 10 + ((i * 17 + month * 29 + month * i) % 40))
		};
	});
export type Order = ReturnType<typeof makeOrders>[number];

/** After a change of units, price or discount, the total follows. A total that the user typed stays. */
export const retotal = <T extends Order>(
	list: T[],
	edits: readonly { key: unknown; changes: object }[]
) => {
	const changed = new Set(
		edits.filter((edit) => !('total' in edit.changes)).map((edit) => edit.key)
	);
	return list.map((order) =>
		changed.has(order.id)
			? { ...order, total: amount(order.units, order.price, order.discount) }
			: order
	);
};
export const signed = (value: number) =>
	bidi(
		new Intl.NumberFormat(locale(), {
			style: 'percent',
			maximumFractionDigits: 1,
			signDisplay: 'exceptZero'
		}).format(value / 100)
	);
