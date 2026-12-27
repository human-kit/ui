export interface NavItem {
	slug: string;
	title: string;
	/** A page that is a guide in a group of components. */
	guide?: boolean;
}

export interface NavGroup {
	label: string;
	items: NavItem[];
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
			{ slug: 'field', title: 'Field' },
			{ slug: 'form', title: 'Form' },
			{ slug: 'dropzone', title: 'Dropzone' },
			{ slug: 'file-upload', title: 'FileUpload' },
			{ slug: 'input', title: 'Input' },
			{ slug: 'mention', title: 'Mention' },
			{ slug: 'numberfield', title: 'NumberField' },
			{ slug: 'pin-input', title: 'PinInput' },
			{ slug: 'radio-group', title: 'RadioGroup' },
			{ slug: 'rating', title: 'Rating' },
			{ slug: 'search-field', title: 'SearchField' },
			{ slug: 'slider', title: 'Slider' },
			{ slug: 'switch', title: 'Switch' },
			{ slug: 'tags-input', title: 'TagsInput' },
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
			{ slug: 'alert-dialog', title: 'AlertDialog' },
			{ slug: 'command', title: 'Command' },
			{ slug: 'dialog', title: 'Dialog' },
			{ slug: 'drawer', title: 'Drawer' },
			{ slug: 'menu', title: 'Menu' },
			{ slug: 'menubar', title: 'Menubar' },
			{ slug: 'popover', title: 'Popover' },
			{ slug: 'preview-card', title: 'PreviewCard' },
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
			{ slug: 'carousel', title: 'Carousel' },
			{ slug: 'collapsible', title: 'Collapsible' },
			{ slug: 'datagrid', title: 'DataGrid' },
			{ slug: 'gantt', title: 'Gantt' },
			{ slug: 'kanban', title: 'Kanban' },
			{ slug: 'link', title: 'Link' },
			{ slug: 'meter', title: 'Meter' },
			{ slug: 'navigation-menu', title: 'NavigationMenu' },
			{ slug: 'pagination', title: 'Pagination' },
			{ slug: 'message-list', title: 'MessageList' },
			{ slug: 'progress', title: 'Progress' },
			{ slug: 'reasoning', title: 'Reasoning' },
			{ slug: 'scroll-area', title: 'ScrollArea' },
			{ slug: 'separator', title: 'Separator' },
			{ slug: 'shimmer', title: 'Shimmer' },
			{ slug: 'scheduler', title: 'Scheduler' },
			{ slug: 'sortable', title: 'Sortable' },
			{ slug: 'stepper', title: 'Stepper' },
			{ slug: 'table', title: 'Table' },
			{ slug: 'tabs', title: 'Tabs' },
			{ slug: 'toolbar', title: 'Toolbar' },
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
			{ slug: 'chart-stream', title: 'Stream' },
			{ slug: 'chart-bar', title: 'Bar' },
			{ slug: 'chart-dot', title: 'Dot' },
			{ slug: 'chart-arc', title: 'Arc' },
			{ slug: 'chart-cell', title: 'Cell' },
			{ slug: 'chart-span', title: 'Span' },
			{ slug: 'chart-lollipop', title: 'Lollipop' },
			{ slug: 'chart-interval', title: 'Interval' },
			{ slug: 'chart-beeswarm', title: 'Beeswarm' },
			{ slug: 'chart-box', title: 'Box' },
			{ slug: 'chart-violin', title: 'Violin' },
			{ slug: 'chart-candlestick', title: 'Candlestick' },
			{ slug: 'chart-bubble', title: 'Bubble' },
			{ slug: 'chart-hexbin', title: 'Hexbin' },
			{ slug: 'chart-contour', title: 'Contour' },
			{ slug: 'chart-parallel', title: 'Parallel' },
			{ slug: 'chart-radar', title: 'Radar' },
			{ slug: 'chart-radial-bar', title: 'RadialBar' },
			{ slug: 'chart-polar-area', title: 'PolarArea' },
			{ slug: 'chart-funnel', title: 'Funnel' },
			{ slug: 'chart-sankey', title: 'Sankey' },
			{ slug: 'chart-chord', title: 'Chord' },
			{ slug: 'chart-waffle', title: 'Waffle' },
			{ slug: 'chart-mosaic', title: 'Mosaic' },
			{ slug: 'chart-geo', title: 'Geo' },
			{ slug: 'chart-icicle', title: 'Icicle' },
			{ slug: 'chart-pack', title: 'Pack' },
			{ slug: 'chart-tree', title: 'Tree' },
			{ slug: 'chart-treemap', title: 'Treemap' },
			{ slug: 'chart-sunburst', title: 'Sunburst' },
			{ slug: 'chart-rule', title: 'Rule' },
			{ slug: 'chart-axis-and-grid', title: 'Axis and Grid' },
			{ slug: 'chart-legend', title: 'Legend' },
			{ slug: 'chart-tooltip', title: 'Tooltip' },
			{ slug: 'chart-data-table', title: 'DataTable' }
		]
	}
];
