export type GridExportMessages = {
	/** The name of the panel that shows while a large export runs. */
	exporting(format: string): string;
	cancel: string;
	done: string;
	canceled: string;
	failed: string;
};

export const en: GridExportMessages = {
	exporting: (format) => `Exporting ${format}…`,
	cancel: 'Cancel',
	done: 'The export is ready',
	canceled: 'Export canceled',
	failed: 'The export failed'
};

export const es: GridExportMessages = {
	exporting: (format) => `Exportando ${format}…`,
	cancel: 'Cancelar',
	done: 'La exportación está lista',
	canceled: 'Exportación cancelada',
	failed: 'No se pudo exportar'
};
