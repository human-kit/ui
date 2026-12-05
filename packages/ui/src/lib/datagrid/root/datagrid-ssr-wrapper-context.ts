import { getContext, setContext } from 'svelte';

const DATAGRID_SSR_WRAPPER_KEY = Symbol('datagrid-ssr-wrapper');

export type DataGridSsrWrapperColumn = {
	id: string;
	header: string;
};

type DataGridSsrWrapperRegistry = {
	upsertColumn: (token: string, column: DataGridSsrWrapperColumn) => void;
	removeColumn: (token: string) => void;
};

export function setDataGridSsrWrapperRegistry(registry: DataGridSsrWrapperRegistry) {
	setContext(DATAGRID_SSR_WRAPPER_KEY, registry);
	return registry;
}

export function useDataGridSsrWrapperRegistry() {
	const registry = getContext<DataGridSsrWrapperRegistry>(DATAGRID_SSR_WRAPPER_KEY);
	if (!registry) {
		throw new Error('DataGrid SSR wrapper registry is not available.');
	}
	return registry;
}
