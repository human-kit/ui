import { cdp } from 'vitest/browser';

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The place of the point in the browser window: a test runs in a frame, which can be scaled. */
function inWindow(x: number, y: number) {
	const frame = window.frameElement?.getBoundingClientRect();
	const scale = frame ? frame.width / window.innerWidth : 1;
	return { x: (frame?.left ?? 0) + x * scale, y: (frame?.top ?? 0) + y * scale };
}

/** Drags the mouse of the browser over the element, from its start to its end. */
export async function dragMouseOver(element: Element) {
	const { left, right, top, height } = element.getBoundingClientRect();
	const send = (type: string, x: number, buttons: number) =>
		cdp().send('Input.dispatchMouseEvent', {
			type: type as 'mousePressed',
			...inWindow(x, top + height / 2),
			button: 'left',
			buttons,
			clickCount: 1
		});
	await send('mousePressed', left + 1, 1);
	for (let step = 1; step <= 5; step++) {
		await send('mouseMoved', left + ((right - left - 2) * step) / 5, 1);
	}
	await send('mouseReleased', right - 1, 0);
	await wait(20);
}

/**
 * The mouse or the pen of the browser itself: its release makes the click that the browser makes,
 * with the capture of the pointer as the browser has it.
 */
export function createPointer(pointerType: 'mouse' | 'pen') {
	const send = (
		type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
		point: { x: number; y: number },
		buttons: number
	): Promise<unknown> =>
		cdp().send('Input.dispatchMouseEvent', {
			type,
			...inWindow(point.x, point.y),
			button: 'left',
			buttons,
			clickCount: 1,
			pointerType
		});

	return {
		down: (point: { x: number; y: number }) => send('mousePressed', point, 1),
		move: (point: { x: number; y: number }) => send('mouseMoved', point, 1),
		async up(point: { x: number; y: number }) {
			await send('mouseReleased', point, 0);
			await wait(60);
		}
	};
}

/**
 * One finger of the browser itself, through the debugging protocol. A synthetic `PointerEvent`
 * starts no scroll and no long press, and it is not captured by the element that it lands on.
 */
export function createFinger() {
	let x = 0;
	let y = 0;
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') => {
		return cdp().send('Input.dispatchTouchEvent', {
			type,
			touchPoints: type === 'touchEnd' ? [] : [{ ...inWindow(x, y), id: 1 }]
		});
	};

	return {
		/** Puts the finger on the element, on its middle or at `offsetY` from its top. */
		async down(element: Element, offsetY?: number) {
			const rect = element.getBoundingClientRect();
			x = rect.left + rect.width / 2;
			y = rect.top + (offsetY ?? rect.height / 2);
			await send('touchStart');
			await wait(20);
		},
		/** Moves the finger by steps, as a hand does. */
		async move(dx: number, dy: number, steps = 8) {
			for (let step = 0; step < steps; step++) {
				x += dx / steps;
				y += dy / steps;
				await send('touchMove');
				await wait(16);
			}
		},
		/** Moves the finger to a point of the page. */
		async moveTo(point: { x: number; y: number }, steps?: number) {
			await this.move(point.x - x, point.y - y, steps);
		},
		async up() {
			await send('touchEnd');
			await wait(20);
		}
	};
}
