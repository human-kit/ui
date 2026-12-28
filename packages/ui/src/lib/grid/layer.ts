/**
 * Adds the element that holds the panels of a module beside the grid. It is out of the flow: in a flex or a grid
 * container of the application, one more element would take room from the grid, or add a gap.
 */
export function addLayer(root: HTMLElement, name: string): HTMLElement {
	const layer = root.ownerDocument.createElement('div');
	layer.setAttribute(name, '');
	layer.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0';
	root.parentElement!.append(layer);
	return layer;
}
