export interface NavItem {
	slug: string;
	title: string;
	/** A page that is a guide in a group of components. */
	guide?: boolean;
	/** The library version that added the component. */
	since?: string;
}

export interface NavGroup {
	label: string;
	items: NavItem[];
}

/** The release whose components show the "New" badge. Move it at the next release that adds some. */
export const NEW_SINCE = '1.23.0';

export function isNew(item: NavItem): boolean {
	return item.since === NEW_SINCE;
}

export const nav: NavGroup[] = [
	{
		label: 'Overview',
		items: [
			{ slug: 'quick-start', title: 'Quick Start' },
			{ slug: 'accessibility', title: 'Accessibility' },
			{ slug: 'motion', title: 'Motion' },
			{ slug: 'ai-agents', title: 'AI agents' },
			{ slug: 'releases', title: 'Releases' },
			{ slug: 'about', title: 'About' }
		]
	},
	{
		label: 'Form',
		items: [
			{ slug: 'button', title: 'Button' },
			{ slug: 'checkbox', title: 'Checkbox' },
			{ slug: 'checkbox-group', title: 'CheckboxGroup' },
			{ slug: 'composer', title: 'Composer' },
			{ slug: 'field', title: 'Field', since: '1.23.0' },
			{ slug: 'form', title: 'Form', since: '1.23.0' },
			{ slug: 'dropzone', title: 'Dropzone' },
			{ slug: 'file-upload', title: 'FileUpload', since: '1.23.0' },
			{ slug: 'input', title: 'Input' },
			{ slug: 'mention', title: 'Mention' },
			{ slug: 'numberfield', title: 'NumberField' },
			{ slug: 'pin-input', title: 'PinInput' },
			{ slug: 'radio-group', title: 'RadioGroup' },
			{ slug: 'rating', title: 'Rating' },
			{ slug: 'search-field', title: 'SearchField' },
			{ slug: 'slider', title: 'Slider' },
			{ slug: 'switch', title: 'Switch' },
			{ slug: 'tags-input', title: 'TagsInput', since: '1.23.0' },
			{ slug: 'textarea', title: 'TextArea' },
			{ slug: 'toggle', title: 'Toggle' },
			{ slug: 'toggle-group', title: 'ToggleGroup' }
		]
	},
	{
		label: 'Pickers',
		items: [
			{ slug: 'autocomplete', title: 'Autocomplete' },
			{ slug: 'color-picker', title: 'ColorPicker' },
			{ slug: 'combobox', title: 'ComboBox' },
			{ slug: 'listbox', title: 'ListBox' },
			{ slug: 'select', title: 'Select' },
			{ slug: 'transfer-list', title: 'TransferList' },
			{ slug: 'calendar', title: 'Calendar' },
			{ slug: 'clock', title: 'Clock' },
			{ slug: 'datepicker', title: 'DatePicker' },
			{ slug: 'daterangepicker', title: 'DateRangePicker' },
			{ slug: 'timepicker', title: 'TimePicker' }
		]
	},
	{
		label: 'Overlays',
		items: [
			{ slug: 'alert-dialog', title: 'AlertDialog', since: '1.23.0' },
			{ slug: 'command', title: 'Command', since: '1.23.0' },
			{ slug: 'dialog', title: 'Dialog' },
			{ slug: 'drawer', title: 'Drawer' },
			{ slug: 'menu', title: 'Menu' },
			{ slug: 'menubar', title: 'Menubar', since: '1.23.0' },
			{ slug: 'popover', title: 'Popover' },
			{ slug: 'preview-card', title: 'PreviewCard', since: '1.23.0' },
			{ slug: 'toast', title: 'Toast' },
			{ slug: 'tooltip', title: 'Tooltip' }
		]
	},
	{
		label: 'Structure',
		items: [
			{ slug: 'accordion', title: 'Accordion' },
			{ slug: 'avatar', title: 'Avatar' },
			{ slug: 'breadcrumbs', title: 'Breadcrumbs' },
			{ slug: 'carousel', title: 'Carousel', since: '1.23.0' },
			{ slug: 'collapsible', title: 'Collapsible' },
			{ slug: 'datagrid', title: 'DataGrid' },
			{ slug: 'gantt', title: 'Gantt', since: '1.24.0' },
			{ slug: 'kanban', title: 'Kanban' },
			{ slug: 'link', title: 'Link', since: '1.23.0' },
			{ slug: 'meter', title: 'Meter', since: '1.23.0' },
			{ slug: 'navigation-menu', title: 'NavigationMenu', since: '1.23.0' },
			{ slug: 'pagination', title: 'Pagination', since: '1.23.0' },
			{ slug: 'message-list', title: 'MessageList', since: '1.23.0' },
			{ slug: 'progress', title: 'Progress' },
			{ slug: 'reasoning', title: 'Reasoning' },
			{ slug: 'scheduler', title: 'Scheduler', since: '1.24.0' },
			{ slug: 'scroll-area', title: 'ScrollArea', since: '1.23.0' },
			{ slug: 'separator', title: 'Separator' },
			{ slug: 'shimmer', title: 'Shimmer' },
			{ slug: 'sortable', title: 'Sortable' },
			{ slug: 'stepper', title: 'Stepper', since: '1.23.0' },
			{ slug: 'table', title: 'Table' },
			{ slug: 'tabs', title: 'Tabs' },
			{ slug: 'toolbar', title: 'Toolbar', since: '1.23.0' },
			{ slug: 'tree', title: 'Tree' }
		]
	},
	{
		label: 'Charts',
		items: [
			{ slug: 'charts', title: 'Introduction', guide: true },
			{ slug: 'chart-recipes', title: 'Recipes', guide: true },
			{ slug: 'chart-accessibility', title: 'Accessibility', guide: true },
			{ slug: 'chart', title: 'Chart' },
			{ slug: 'chart-scales', title: 'Scales' },
			{ slug: 'chart-line', title: 'Line' },
			{ slug: 'chart-area', title: 'Area' },
			{ slug: 'chart-stream', title: 'Stream', since: '1.23.0' },
			{ slug: 'chart-bar', title: 'Bar' },
			{ slug: 'chart-dot', title: 'Dot' },
			{ slug: 'chart-arc', title: 'Arc' },
			{ slug: 'chart-cell', title: 'Cell', since: '1.23.0' },
			{ slug: 'chart-span', title: 'Span', since: '1.23.0' },
			{ slug: 'chart-lollipop', title: 'Lollipop', since: '1.23.0' },
			{ slug: 'chart-interval', title: 'Interval', since: '1.23.0' },
			{ slug: 'chart-beeswarm', title: 'Beeswarm', since: '1.23.0' },
			{ slug: 'chart-box', title: 'Box', since: '1.23.0' },
			{ slug: 'chart-violin', title: 'Violin', since: '1.23.0' },
			{ slug: 'chart-candlestick', title: 'Candlestick', since: '1.23.0' },
			{ slug: 'chart-bubble', title: 'Bubble', since: '1.23.0' },
			{ slug: 'chart-hexbin', title: 'Hexbin', since: '1.23.0' },
			{ slug: 'chart-contour', title: 'Contour', since: '1.23.0' },
			{ slug: 'chart-parallel', title: 'Parallel', since: '1.23.0' },
			{ slug: 'chart-radar', title: 'Radar', since: '1.23.0' },
			{ slug: 'chart-radial-bar', title: 'RadialBar', since: '1.23.0' },
			{ slug: 'chart-polar-area', title: 'PolarArea', since: '1.23.0' },
			{ slug: 'chart-funnel', title: 'Funnel', since: '1.23.0' },
			{ slug: 'chart-sankey', title: 'Sankey', since: '1.23.0' },
			{ slug: 'chart-chord', title: 'Chord', since: '1.23.0' },
			{ slug: 'chart-waffle', title: 'Waffle', since: '1.23.0' },
			{ slug: 'chart-mosaic', title: 'Mosaic', since: '1.23.0' },
			{ slug: 'chart-geo', title: 'Geo', since: '1.23.0' },
			{ slug: 'chart-icicle', title: 'Icicle', since: '1.23.0' },
			{ slug: 'chart-pack', title: 'Pack', since: '1.23.0' },
			{ slug: 'chart-tree', title: 'Tree', since: '1.23.0' },
			{ slug: 'chart-treemap', title: 'Treemap', since: '1.23.0' },
			{ slug: 'chart-sunburst', title: 'Sunburst', since: '1.23.0' },
			{ slug: 'chart-rule', title: 'Rule' },
			{ slug: 'chart-axis-and-grid', title: 'Axis and Grid' },
			{ slug: 'chart-legend', title: 'Legend' },
			{ slug: 'chart-tooltip', title: 'Tooltip' },
			{ slug: 'chart-data-table', title: 'DataTable' }
		]
	}
];
