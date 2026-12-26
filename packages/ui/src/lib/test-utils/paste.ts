/** Pastes a text into the element, as a clipboard paste does. */
export function pasteText(target: HTMLElement, text: string) {
	const data = new DataTransfer();
	data.setData('text/plain', text);
	const event = new ClipboardEvent('paste', {
		clipboardData: data,
		bubbles: true,
		cancelable: true
	});
	// Firefox drops the data of the init of a script event, and a real paste has it.
	if (!event.clipboardData?.getData('text/plain')) {
		Object.defineProperty(event, 'clipboardData', { value: data });
	}
	target.dispatchEvent(event);
}
