// The registry of the benchmark: one entry per demo in demos/. A new component needs its demo
// file and its entry here.
//
//   covers       the exports of the package that the demo measures (default: ['./<name>'])
//   copies       how many copies the mount, update and heap measurements mount
//   since        the first version whose API the demo needs, when the build cannot tell
//   interaction  the main interaction, as data:
//     do         click | hover | press | type | drag | wheel
//     on         a Playwright selector of the target
//     key, text  what `press` presses and `type` types; `by` is the [x, y] of a drag or a wheel
//     until      what ends the measurement: a CSS selector that becomes visible, `text=...`,
//                or 'change' (the first change of the DOM, of a value or of a scroll position)
//     before     actions that are not measured
//     reset      how to go back for the warm measurement: a key, 'away' (move the pointer
//                out) or an action; without it there is only a cold measurement

const click = (on, until = 'change', reset) => ({ do: 'click', on, until, reset });
const press = (on, key, reset) => ({ do: 'press', on, key, until: 'change', reset });
const type = (on, text, until = 'change', reset = { do: 'erase', on }) => ({
	do: 'type',
	on,
	text,
	until,
	reset
});
const drag = (on, by, reset) => ({ do: 'drag', on, by, until: 'change', reset });
const opens = (name, until, reset = 'Escape') => click(`role=button[name="${name}"]`, until, reset);

const button = (name) => `role=button[name="${name}"]`;

export const components = {
	accordion: {
		interaction: click(button('Billing'), '[aria-expanded="true"]', {
			do: 'click',
			on: button('Billing')
		})
	},
	'alert-dialog': { interaction: opens('Delete project', '[role="alertdialog"]') },
	autocomplete: { copies: 50, interaction: type('input', 'an') },
	avatar: { copies: 500 },
	breadcrumbs: { copies: 200 },
	button: { copies: 500, interaction: click('button') },
	calendar: { copies: 20, interaction: click(button('Next month'), 'change', 'Escape') },
	carousel: {
		copies: 50,
		interaction: click('role=button[name=/^Next/]', 'change', {
			do: 'click',
			on: 'role=button[name=/^Previous/]'
		})
	},
	checkbox: {
		copies: 500,
		interaction: click('role=checkbox', '[aria-checked="true"]', {
			do: 'click',
			on: 'role=checkbox'
		})
	},
	'checkbox-group': {
		interaction: click('role=checkbox >> nth=1', 'change', {
			do: 'click',
			on: 'role=checkbox >> nth=1'
		})
	},
	clock: { copies: 20, interaction: press('role=spinbutton >> nth=0', 'ArrowUp', 'ArrowDown') },
	collapsible: {
		interaction: click('button', '[aria-expanded="true"]', { do: 'click', on: 'button' })
	},
	'color-picker': {
		copies: 50,
		interaction: press('role=slider >> nth=-1', 'ArrowRight', 'ArrowLeft')
	},
	combobox: { interaction: opens('Show fruits', '[role="listbox"]') },
	command: { copies: 50, interaction: type('input', 'an') },
	composer: { copies: 10, interaction: type('[contenteditable="true"]', 'hello') },
	'composer-export': {
		covers: ['./composer/html', './composer/markdown'],
		copies: 10,
		interaction: type('[contenteditable="true"]', 'hello')
	},
	datagrid: { copies: 10, interaction: press('role=gridcell >> nth=0', 'ArrowDown', 'ArrowUp') },
	datepicker: { copies: 50, interaction: opens('Open calendar', '[role="grid"]') },
	daterangepicker: { copies: 20, interaction: opens('Open calendar', '[role="grid"]') },
	dialog: { interaction: opens('Open dialog', '[role="dialog"]') },
	drawer: { interaction: opens('Open drawer', '[role="dialog"]') },
	dropzone: { copies: 200 },
	field: { copies: 200, interaction: type('input', 'a') },
	'file-upload': { interaction: click('role=button[name=/^Remove/] >> nth=0') },
	form: { copies: 100, covers: ['./form'], interaction: type('input', 'a') },
	'form-schema': { covers: ['./form/schema'], interaction: click('button') },
	input: {
		covers: ['./input', './label'],
		copies: 500,
		interaction: type('input', 'a')
	},
	kanban: { copies: 10, interaction: press('[data-kanban-card] >> nth=0', 'Enter', 'Escape') },
	link: { copies: 500, interaction: { do: 'hover', on: 'a', until: 'change', reset: 'away' } },
	listbox: { interaction: press('role=option >> nth=0', 'ArrowDown', 'ArrowUp') },
	menu: { interaction: opens('Actions 0', '[role="menu"]') },
	menubar: {
		interaction: click('role=menuitem[name="File"]', '[role="menu"]', 'Escape')
	},
	mention: { interaction: type('textarea', '@a', '[role="listbox"]') },
	'message-list': { copies: 20, interaction: click(button('Send')) },
	meter: { copies: 200 },
	'navigation-menu': {
		interaction: click(button('Components'), 'a[href="#menu"]', 'Escape')
	},
	numberfield: {
		interaction: click('button >> nth=1', 'change', { do: 'click', on: 'button >> nth=0' })
	},
	'overflow-row': {
		interaction: click(button('Resize'), 'change', { do: 'click', on: button('Resize') })
	},
	pagination: {
		interaction: click('role=button[name=/^Next/]', 'change', {
			do: 'click',
			on: 'role=button[name=/^Previous/]'
		})
	},
	'pin-input': { interaction: type('input >> nth=0', '1') },
	popover: { interaction: opens('Open popover', 'text=Popover content') },
	'preview-card': {
		interaction: { do: 'hover', on: 'a', until: 'text=The keys, the focus', reset: 'away' }
	},
	progress: { copies: 500 },
	'radio-group': {
		interaction: click('role=radio[name="Large"]', 'change', {
			do: 'click',
			on: 'role=radio[name="Medium"]'
		})
	},
	rating: {
		interaction: click('role=radio >> nth=3', 'change', { do: 'click', on: 'role=radio >> nth=2' })
	},
	reasoning: {
		interaction: click('button >> nth=0', 'change', { do: 'click', on: 'button >> nth=0' })
	},
	'scroll-area': {
		copies: 20,
		interaction: {
			do: 'wheel',
			on: 'text=Apple Bogota >> nth=0',
			by: [0, 60],
			until: 'change',
			reset: { do: 'wheel', on: 'text=Fig >> nth=0', by: [0, -60] }
		}
	},
	'search-field': { interaction: type('input', 'a') },
	select: { interaction: click('[aria-haspopup="listbox"]', '[role="listbox"]', 'Escape') },
	separator: { copies: 500 },
	splitter: {
		covers: [],
		interaction: drag('role=separator', [40, 0])
	},
	shimmer: { copies: 200 },
	slider: { interaction: drag('role=slider', [40, 0]) },
	sortable: { copies: 20, interaction: drag('text=Task 1 0', [0, 40]) },
	stepper: {
		interaction: click(button('Continue'), 'change', { do: 'click', on: button('Back') })
	},
	switch: {
		copies: 500,
		interaction: click('role=switch', '[aria-checked="true"]', { do: 'click', on: 'role=switch' })
	},
	table: { copies: 10, interaction: click('role=gridcell >> nth=4') },
	tabs: {
		interaction: click('role=tab[name="Billing"]', 'change', {
			do: 'click',
			on: 'role=tab[name="Overview"]'
		})
	},
	'tags-input': {
		interaction: {
			do: 'press',
			before: [{ do: 'type', on: 'input', text: 'new' }],
			on: 'input',
			key: 'Enter',
			until: 'change'
		}
	},
	textarea: { copies: 500, interaction: type('textarea', 'a') },
	timepicker: { interaction: press('role=spinbutton >> nth=0', 'ArrowUp', 'ArrowDown') },
	toast: { interaction: click(button('Add toast 0'), 'text=File saved') },
	toggle: {
		copies: 500,
		interaction: click('button', '[aria-pressed="true"]', { do: 'click', on: 'button' })
	},
	'toggle-group': {
		interaction: click(button('Italic'), 'change', { do: 'click', on: button('Italic') })
	},
	toolbar: { interaction: press(button('New'), 'ArrowRight', 'ArrowLeft') },
	tooltip: {
		interaction: { do: 'hover', on: 'button', until: '[role="tooltip"]', reset: 'away' }
	},
	'transfer-list': {
		copies: 20,
		interaction: click('role=option >> nth=2', 'change', {
			do: 'click',
			on: 'role=option >> nth=2'
		})
	},
	tree: { copies: 50, interaction: press('role=treeitem >> nth=0', 'ArrowDown', 'ArrowUp') },

	// The chart and its marks. The composed chart is the one with a pointer interaction.
	chart: {
		covers: ['./chart', './chart/scales/time'],
		copies: 10,
		interaction: {
			do: 'hover',
			on: '[data-chart-plot], svg >> nth=0',
			until: 'change',
			reset: 'away'
		}
	},
	'chart-arc': { covers: ['./chart/scales/band'], copies: 10 },
	'chart-axes': { covers: [], copies: 10 },
	'chart-bar': { covers: [], copies: 10 },
	'chart-beeswarm': { covers: [], copies: 10 },
	'chart-box': { covers: ['./chart/transforms/quartiles'], copies: 10 },
	'chart-bubble': { covers: [], copies: 10 },
	'chart-candlestick': { covers: [], copies: 10 },
	'chart-cell': { covers: [], copies: 10 },
	'chart-chord': { covers: [], copies: 10 },
	'chart-contour': { covers: [], copies: 10 },
	'chart-dot': { covers: [], copies: 10 },
	'chart-funnel': { covers: [], copies: 10 },
	'chart-geo': { covers: ['./chart/projections/equal-earth'], copies: 10 },
	'chart-hexbin': { covers: [], copies: 10 },
	'chart-icicle': { covers: [], copies: 10 },
	'chart-interval': { covers: [], copies: 10 },
	'chart-line': { covers: [], copies: 10 },
	'chart-lollipop': { covers: [], copies: 10 },
	'chart-mosaic': { covers: [], copies: 10 },
	'chart-pack': { covers: [], copies: 10 },
	'chart-parallel': { covers: [], copies: 10 },
	'chart-polar-area': { covers: [], copies: 10 },
	'chart-projections': {
		covers: [
			'./chart/projections/albers',
			'./chart/projections/equirectangular',
			'./chart/projections/mercator'
		],
		copies: 10
	},
	'chart-radar': { covers: [], copies: 10 },
	'chart-radial-bar': { covers: [], copies: 10 },
	'chart-rule': { covers: [], copies: 10 },
	'chart-sankey': { covers: [], copies: 10 },
	'chart-scales': {
		covers: [
			'./chart/scales/color',
			'./chart/scales/linear',
			'./chart/scales/log',
			'./chart/scales/point',
			'./chart/scales/power',
			'./chart/scales/week'
		],
		copies: 5
	},
	'chart-span': { covers: [], copies: 10 },
	'chart-stream': { covers: [], copies: 10 },
	'chart-sunburst': { covers: [], copies: 10 },
	'chart-transforms': {
		covers: [
			'./chart/transforms/bin',
			'./chart/transforms/calendar',
			'./chart/transforms/density',
			'./chart/transforms/waterfall'
		],
		copies: 5
	},
	'chart-tree': { covers: [], copies: 10 },
	'chart-treemap': { covers: [], copies: 10 },
	'chart-violin': { covers: [], copies: 10 },
	'chart-waffle': { covers: [], copies: 10 }
};

export const DEFAULT_COPIES = 100;

export const names = Object.keys(components).sort();

export const coversOf = (name) => components[name].covers ?? [`./${name}`];

export const copiesOf = (name) => components[name].copies ?? DEFAULT_COPIES;
