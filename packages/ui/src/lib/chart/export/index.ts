/**
 * The image of a chart, as SVG or PNG, with the colors and the fonts that the page shows. It reads
 * the element of `Chart.Root`, thus it needs a browser.
 */

/** How to make the image. */
export type ChartImageOptions = {
	/**
	 * The color behind the chart. The default is the first background color of the chart or of an
	 * element around it, and white without one. `transparent` gives no background.
	 */
	background?: string;
	/** The space around the chart, in pixels. The default is 12. */
	padding?: number;
};

/** How to make a PNG image. */
export type ChartPngOptions = ChartImageOptions & {
	/** The number of pixels of the image for each CSS pixel. The default is 2. */
	scale?: number;
};

const SVG = 'http://www.w3.org/2000/svg';

/** The properties that give a shape or a text its look. */
const LOOK = [
	'fill',
	'fill-opacity',
	'stroke',
	'stroke-width',
	'stroke-opacity',
	'stroke-linecap',
	'stroke-linejoin',
	'stroke-dasharray',
	'opacity',
	'visibility',
	'display',
	'font-family',
	'font-size',
	'font-weight',
	'font-style',
	'font-variant-numeric',
	'letter-spacing',
	'direction',
	'paint-order',
	'vector-effect',
	'r'
];
/** The attributes that only have a use in the page. */
const PAGE = /^(role|tabindex|class|aria-.+|data-.+)$/;

const TRANSPARENT = /^(transparent|rgba\(.*,\s*0\)|.*\/\s*0\))$/;

function backgroundOf(element: Element): string {
	for (let node: Element | null = element; node; node = node.parentElement) {
		const color = getComputedStyle(node).backgroundColor;
		if (!TRANSPARENT.test(color)) return color;
	}
	return '#fff';
}

function node(name: string, attributes: Record<string, string | number>): SVGElement {
	const element = document.createElementNS(SVG, name);
	for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
	return element;
}

/** A copy of the plot where each element has its look in its own `style`. */
function copyPlot(plot: SVGSVGElement): SVGSVGElement {
	const copy = plot.cloneNode(true) as SVGSVGElement;
	const from = [plot, ...plot.querySelectorAll('*')];
	const to = [copy, ...copy.querySelectorAll('*')];
	for (let i = 0; i < to.length; i++) {
		const style = getComputedStyle(from[i]!);
		to[i]!.setAttribute(
			'style',
			LOOK.map((name) => [name, style.getPropertyValue(name)])
				.filter(([, value]) => value)
				.map(([name, value]) => `${name}:${value}`)
				.join(';')
		);
		for (const { name } of [...to[i]!.attributes]) {
			if (PAGE.test(name)) to[i]!.removeAttribute(name);
		}
	}
	return copy;
}

/** A text of the page, at its place. */
function textOf(element: Element, origin: DOMRect): SVGElement | null {
	const range = document.createRange();
	// The text only: not the swatch of a legend item.
	const texts = [...element.childNodes].filter((n) => n.textContent?.trim());
	if (!texts.length) return null;
	range.setStartBefore(texts[0]!);
	range.setEndAfter(texts[texts.length - 1]!);
	const box = range.getBoundingClientRect();
	const style = getComputedStyle(element);
	const rtl = style.direction === 'rtl';
	const text = node('text', {
		x: (rtl ? box.right : box.left) - origin.left,
		y: box.top + box.height / 2 - origin.top,
		'dominant-baseline': 'central',
		direction: style.direction,
		fill: style.color,
		'font-family': style.fontFamily,
		'font-size': style.fontSize,
		'font-weight': style.fontWeight
	});
	text.textContent = element.textContent!.replace(/\s+/g, ' ').trim();
	return text;
}

/** The swatch of a legend item: its box with its color, or its symbol. */
function swatchOf(item: Element, origin: DOMRect): SVGElement | null {
	const swatch = item.querySelector('[data-swatch]') ?? item.firstElementChild;
	if (!swatch) return null;
	const box = swatch.getBoundingClientRect();
	if (!box.width || !box.height) return null;
	const style = getComputedStyle(swatch);
	const symbol = swatch.querySelector('path');
	if (symbol) {
		return node('path', {
			d: symbol.getAttribute('d')!,
			fill: getComputedStyle(symbol).fill,
			transform: `translate(${box.left + box.width / 2 - origin.left},${box.top + box.height / 2 - origin.top})`
		});
	}
	if (TRANSPARENT.test(style.backgroundColor)) return null;
	return node('rect', {
		x: box.left - origin.left,
		y: box.top - origin.top,
		width: box.width,
		height: box.height,
		rx: parseFloat(style.borderTopLeftRadius) || 0,
		fill: style.backgroundColor
	});
}

function picture(figure: Element, options: ChartImageOptions) {
	const plot = figure.querySelector<SVGSVGElement>('svg[data-plot]');
	if (!plot) throw new Error('chartSvg: the element has no `Chart.Plot`.');
	const padding = options.padding ?? 12;
	const title = figure.querySelector(':scope > figcaption');
	const items = [...figure.querySelectorAll('[data-legend-item]')];
	// The box around the parts of the chart. A data table or a control in the figure is not a part.
	const boxes = [plot, title, ...items].flatMap((part) => {
		const box = part?.getBoundingClientRect();
		return box && box.width && box.height ? [box] : [];
	});
	const left = Math.min(...boxes.map((box) => box.left)) - padding;
	const top = Math.min(...boxes.map((box) => box.top)) - padding;
	const width = Math.ceil(Math.max(...boxes.map((box) => box.right)) + padding - left);
	const height = Math.ceil(Math.max(...boxes.map((box) => box.bottom)) + padding - top);
	const origin = new DOMRect(left, top, width, height);

	const svg = node('svg', { width, height, viewBox: `0 0 ${width} ${height}` });
	const background = options.background ?? backgroundOf(figure);
	if (background !== 'transparent') {
		svg.append(node('rect', { width: '100%', height: '100%', fill: background }));
	}
	const copy = copyPlot(plot);
	const box = plot.getBoundingClientRect();
	for (const [name, value] of [
		['x', box.left - left],
		['y', box.top - top],
		['width', box.width],
		['height', box.height],
		['overflow', 'visible']
	] as const) {
		copy.setAttribute(name, String(value));
	}
	svg.append(copy);
	const extra = [
		title && textOf(title, origin),
		...items.flatMap((item) => [swatchOf(item, origin), textOf(item, origin)])
	];
	for (const element of extra) if (element) svg.append(element);
	return { source: new XMLSerializer().serializeToString(svg), width, height };
}

/** The chart as the text of an SVG document: the title, the plot and the legend. */
export function chartSvg(figure: Element, options: ChartImageOptions = {}): string {
	return picture(figure, options).source;
}

/**
 * The chart as a PNG image. The text uses the fonts that the system has: an image cannot load the
 * web fonts of the page.
 */
export async function chartPng(figure: Element, options: ChartPngOptions = {}): Promise<Blob> {
	const { source, width, height } = picture(figure, options);
	const scale = options.scale ?? 2;
	const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
	try {
		const image = new Image();
		image.src = url;
		await image.decode();
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(width * scale);
		canvas.height = Math.round(height * scale);
		canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
		if (!blob) throw new Error('chartPng: the browser made no image.');
		return blob;
	} finally {
		URL.revokeObjectURL(url);
	}
}
